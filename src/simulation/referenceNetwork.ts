import type { SimulationMode } from '../circuit/document';
import type { NetBranch } from './nets';
import type { DamageMap } from './ratings';

/** 并查集只用于电气连通与理想电压约束，不把磁耦合当成导线。 */
class Groups {
  /** 每个节点当前的代表元。 */ private readonly parents: number[];
  /** 初始化互不连接的节点。 */
  constructor(size: number) { this.parents = Array.from({ length: size }, (_, i) => i); }
  /** 路径压缩查找。 */
  find(index: number): number {
    while (this.parents[index] !== index) {
      this.parents[index] = this.parents[this.parents[index]!]!;
      index = this.parents[index]!;
    }
    return index;
  }
  /** 合并节点；已相连时返回 false。 */
  join(a: number, b: number): boolean {
    const left = this.find(a), right = this.find(b);
    this.parents[left] = right;
    return left !== right;
  }
}

/** 拒绝电阻档接入有源网络，两个电阻表也不能同时向同一网络施加激励。 */
function validateOhmmeters(branches: NetBranch[], size: number, node: (id: string, pin: string) => number) {
  const groups = new Groups(size);
  const coupled = new Map<string, number>();
  // 此处只检查供能关系，包含电容与磁耦合；不会把绕组或差分表笔短接。
  for (const { part, definition, port } of branches) {
    const a = node(part.id, port.positive), b = node(part.id, port.negative);
    groups.join(a, b);
    if (!definition.coupledPorts?.includes(port.id)) continue;
    const previous = coupled.get(part.id);
    if (previous !== undefined) groups.join(a, previous);
    coupled.set(part.id, a);
  }
  const supplies = new Set<number>();
  const meters = new Map<number, Set<string>>();
  for (const { part, definition, port, positiveConnected } of branches) {
    const group = groups.find(node(part.id, port.positive));
    if (definition.source) supplies.add(group);
    if (!positiveConnected || !definition.resistanceMeasurement?.(part.parameters, port.id)) continue;
    const ids = meters.get(group) ?? new Set<string>();
    ids.add(part.id);
    meters.set(group, ids);
  }
  for (const [group, ids] of meters) {
    const name = [...ids].join('、');
    if (supplies.has(group)) throw new Error(`${name}：当前档位自带测试电源，请断开被测电源并放电后测量`);
    if (ids.size > 1) throw new Error(`${name}：同一网络不能同时使用两台仪表的测试电源`);
  }
}

/** 为隔离绕组选择局部零点；不引入漏电电阻，也不改变各端口的电流路径。 */
export function referenceNodes(
  branches: NetBranch[], mode: SimulationMode, size: number, node: (id: string, pin: string) => number,
  damage: DamageMap, anchors: number[],
): number[] {
  const wired = new Groups(size), live = new Groups(size), constraints = new Groups(size);
  for (const { part, port } of branches) {
    const a = node(part.id, port.positive), b = node(part.id, port.negative);
    const constraint = port.connection?.[mode];
    const burned = damage.has(part.id);
    if (!burned && constraint === 'ideal-voltage' && !constraints.join(a, b)) {
      throw new Error(`${part.id}·${port.label} 形成理想电压约束环：电压冲突或电流不唯一`);
    }
    if (constraint === 'open') continue;
    wired.join(a, b);
    if (!burned) live.join(a, b);
  }
  const grounded = new Set(anchors.map((anchor) => wired.find(anchor)));
  for (const { part, port } of branches) {
    if (damage.has(part.id)) continue;
    for (const pin of [port.positive, port.negative]) {
      if (!grounded.has(wired.find(node(part.id, pin)))) {
        throw new Error(`${part.id}.${pin} 悬浮：请为当前模式提供到参考网络的通路`);
      }
    }
  }
  validateOhmmeters(branches.filter(({ part }) => !damage.has(part.id)), size, node);
  const references = new Map<number, number>();
  // 显式地/电源参考端优先；被烧毁件拆开的剩余浮岛以自身首节点定零。
  for (const anchor of anchors) if (!references.has(live.find(anchor))) references.set(live.find(anchor), anchor);
  return Array.from({ length: size }, (_, index) => {
    const group = live.find(index);
    const reference = references.get(group) ?? index;
    references.set(group, reference);
    return reference;
  });
}

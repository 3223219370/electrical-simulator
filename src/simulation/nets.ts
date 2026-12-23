import { terminalKey, type Circuit, type PartInstance, type SimulationMode, type Terminal } from '../circuit/document';
import type { PartDefinition } from '../parts/definition';
import { getPart } from '../parts/registry';
import type { DamageMap } from './ratings';
import { analyzeWires, type Link } from './wireGraph';

/** 只有确认恰好两个独立引脚的器件才进入测量、约束检查与 KCL。 */
export interface NetBranch {
  /** 电路实例及用户参数。 */
  part: PartInstance;
  /** 提供本支路的拓扑和网表模型。 */
  definition: PartDefinition;
  /** 同一对引脚同时用于测量电压、定向电流和验证参考通路。 */
  pins: readonly [positive: string, negative: string];
}

/** 路径压缩的并查集，用于检查到参考地的通路及理想电压约束环。 */
class Groups {
  /** 每个节点当前的代表元。 */
  private readonly parents: number[];
  /** 初始时各节点互不连通。 */
  constructor(size: number) { this.parents = Array.from({ length: size }, (_, i) => i); }
  /** 查找代表元，缩短后来查询的路径。 */
  find(index: number): number {
    while (this.parents[index] !== index) {
      this.parents[index] = this.parents[this.parents[index]!]!;
      index = this.parents[index]!;
    }
    return index;
  }
  /** 合并两个集合；返回 false 说明这两个点本来就已连通。 */
  join(a: number, b: number): boolean {
    const left = this.find(a);
    const right = this.find(b);
    this.parents[left] = right;
    return left !== right;
  }
}

/** 归并理想导线和显式接地，选好参考点后只把仍可测量的支路交给求解器。 */
export function resolveNets(circuit: Circuit, mode: SimulationMode, damage: DamageMap) {
  const connected = new Set<string>();
  for (const { from, to } of circuit.wires) {
    connected.add(from.partId);
    connected.add(to.partId);
  }
  const pins = new Map<string, number>();
  const links: Link[] = [];
  const branches: NetBranch[] = [];
  const grounds: { id: string; pin: number }[] = [];
  let sourceReference: number | undefined;
  const partIds = new Set<string>();
  for (const part of circuit.parts) {
    if (partIds.has(part.id)) throw new Error(`元件编号重复：${part.id}`);
    partIds.add(part.id);
    // 没有任何外部连线的元件还在布置阶段，不能成为参考点或触发悬空检查。
    if (!connected.has(part.id)) continue;
    const definition = getPart(part.type);
    const [a, b] = definition.pins;
    if (definition.groundPin !== undefined) {
      if (definition.pins.length !== 1 || a?.id !== definition.groundPin) throw new Error(`${part.id} 的地符号必须声明唯一的接地端子`);
    } else {
      if (definition.pins.length !== 2) {
        throw new Error(`${part.id}（${definition.name}）有 ${definition.pins.length} 个端子；当前仅支持二端支路和单端地，无法确定各端电流`);
      }
      if (!a || !b || a.id === b.id) throw new Error(`${part.id} 缺少两个不同的支路测量端子`);
      branches.push({ part, definition, pins: [a.id, b.id] });
    }
    for (const pin of definition.pins) {
      const index = pins.size;
      pins.set(terminalKey({ partId: part.id, pinId: pin.id }), index);
      if (pin.id === definition.groundPin) grounds.push({ id: part.id, pin: index });
      if (pin.id === definition.referencePin) sourceReference ??= index;
    }
  }
  const reference = grounds.length ? pins.size : sourceReference;
  if (reference === undefined) throw new Error('请添加参考地，或接入带负端参考的电压源');
  /** 只允许文档中实际声明的端子，导线不能生成新的隐式节点。 */
  function contact(terminal: Terminal) {
    const index = pins.get(terminalKey(terminal));
    if (index === undefined) throw new Error(`不存在的端子：${terminal.partId}.${terminal.pinId}`);
    return index;
  }
  const wireIds = new Set<string>();
  for (const { id, from, to } of circuit.wires) {
    if (wireIds.has(id)) throw new Error(`导线编号重复：${id}`);
    wireIds.add(id);
    links.push({ id, ground: false, from: contact(from), to: contact(to) });
  }
  for (const { id, pin } of grounds) links.push({ id, ground: true, from: pin, to: reference });
  const size = pins.size + Number(grounds.length > 0);
  const { net, netCount, postorder } = analyzeWires(size, reference, links);
  /** 同一条理想导线上的端子归并为同一个电气节点。 */
  function netNode(partId: string, pinId: string): number {
    return net[contact({ partId, pinId })]!;
  }
  const references = referenceNodes(branches, mode, netCount, netNode, damage);
  // 不给烧毁件盖章，也不伪造两个独立浮岛间的端电压（如横跨两岛的直流电容）。
  const observable = branches.filter(({ part: { id }, pins: [a, b] }) =>
    !damage.has(id) && references[netNode(id, a)] === references[netNode(id, b)]);
  const measuredWires = postorder.filter(({ bridge }) => bridge && !bridge.ground).length;
  return {
    branches: observable, size, contact, postorder, ambiguous: circuit.wires.length - measuredWires,
    /** 获取引擎使用的数值节点名，用户文本不会进入网表。 */
    node(partId: string, pinId: string) {
      const index = netNode(partId, pinId);
      return references[index] === index ? '0' : String(index);
    },
  };
}

/** 保留原有悬空检查；仅为因烧毁而分离的电气网络各选一个参考点，不添加导通支路。 */
function referenceNodes(
  branches: NetBranch[], mode: SimulationMode, size: number, node: (id: string, pin: string) => number, damage: DamageMap,
): number[] {
  const wiredPaths = new Groups(size);
  const livePaths = damage.size ? new Groups(size) : wiredPaths;
  const constraints = new Groups(size);
  for (const { part, definition, pins: [first, second] } of branches) {
    const a = node(part.id, first);
    const b = node(part.id, second);
    const constraint = definition.connection?.[mode];
    const burned = damage.has(part.id);
    if (!burned && constraint === 'ideal-voltage' && !constraints.join(a, b)) {
      throw new Error(`${part.id} 形成理想电压约束环：电压冲突或电流不唯一`);
    }
    if (constraint === 'open') continue;
    wiredPaths.join(a, b);
    if (livePaths !== wiredPaths && !burned) livePaths.join(a, b);
  }
  for (const { part, pins } of branches) {
    if (damage.has(part.id)) continue;
    for (const pin of pins) {
      if (wiredPaths.find(node(part.id, pin)) !== wiredPaths.find(0)) {
        throw new Error(`${part.id}.${pin} 悬浮：请为当前模式提供到参考网络的通路`);
      }
    }
  }
  // 每个分离网络只重命名一个节点为 0，与别的网络共享求解基准但不增加电流路径。
  const grounds = new Map<number, number>();
  return Array.from({ length: size }, (_, index) => {
    const group = livePaths.find(index);
    const reference = grounds.get(group) ?? index;
    grounds.set(group, reference);
    return reference;
  });
}

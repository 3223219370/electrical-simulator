import type { NetBranch } from './nets';
import { branchTerminals, WiringError } from './wiringError';

/** 拓扑校验已认定的理想约束，诊断不再按元件类型重新判定。 */
export interface IdealConnection {
  /** 正端电气节点。 */ a: number;
  /** 负端电气节点。 */ b: number;
  /** 可定位到画布的原始支路。 */ branch: NetBranch;
}

/** 只在闭环时回溯两端间唯一的既有路径，同一网络的旁支不参与高亮。 */
function constraintLoop(closing: IdealConnection, previous: IdealConnection[]): NetBranch[] {
  const adjacent = new Map<number, IdealConnection[]>();
  for (const edge of previous) {
    for (const node of [edge.a, edge.b]) {
      const list = adjacent.get(node) ?? [];
      list.push(edge);
      adjacent.set(node, list);
    }
  }
  const queue = [closing.a], via = new Map<number, IdealConnection | null>([[closing.a, null]]);
  for (let i = 0; i < queue.length && !via.has(closing.b); i++) {
    const from = queue[i]!;
    for (const edge of adjacent.get(from) ?? []) {
      const next = from === edge.a ? edge.b : edge.a;
      if (via.has(next)) continue;
      via.set(next, edge);
      queue.push(next);
    }
  }
  const loop = [closing.branch];
  // 并查集已确认两端连通，除起点外的每个回溯节点都有来路。
  for (let cursor = closing.b; cursor !== closing.a;) {
    const edge = via.get(cursor)!;
    loop.push(edge.branch);
    cursor = cursor === edge.a ? edge.b : edge.a;
  }
  return loop;
}

/** 区分导线短接、电流表并接和其他约束环，并返回参与冲突的端子。 */
export function voltageConflict(closing: IdealConnection, previous: IdealConnection[]): WiringError {
  const { branch } = closing;
  if (closing.a === closing.b) {
    const reason = branch.definition.source ? '电源两端被导线短接，请断开旁路并接入负载' : '两端属于同一电气节点，支路电流无法唯一确定';
    return new WiringError(`${branch.part.id}：${reason}。`, branchTerminals(branch));
  }
  const loop = constraintLoop(closing, previous);
  const meter = loop.find((b) => b.definition.instrument === 'ammeter');
  const source = loop.find((b) => b.definition.source);
  const ids = loop.map((b) => b.part.id).join('、');
  const message = loop.length === 2 && meter && source
    ? `${meter.part.id} 直接并在电源 ${source.part.id} 两端。请断开一侧接线，把电流表串入要测量的支路。`
    : `${ids} 形成理想电压约束环：电压冲突或电流不唯一。请检查这些端子之间的接线。`;
  return new WiringError(message, loop.flatMap(branchTerminals));
}

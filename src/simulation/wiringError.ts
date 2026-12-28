import type { Terminal } from '../circuit/document';
import type { NetBranch } from './nets';

/** 拓扑检查确认的端子，按元件分组；坐标随画布布局变化而变化。 */
export type WiringTargets = ReadonlyMap<string, ReadonlySet<string>>;

/** 一个支路的两个物理接线端；不用端口显示名称反推引脚。 */
export function branchTerminals({ part, port }: NetBranch): Terminal[] {
  return [port.positive, port.negative].map((pinId) => ({ partId: part.id, pinId }));
}

/** 只有能指出实际接线端的错误才提供定位。求解器或全局参考点错误仍保留原文。 */
export class WiringError extends Error {
  /** 同一个插孔可能属于多个测量端口，只高亮一次。 */
  readonly targets: WiringTargets;

  /** 在诊断产生处同时记录原因和受影响端子。 */
  constructor(message: string, terminals: Terminal[]) {
    super(message);
    const targets = new Map<string, Set<string>>();
    for (const { partId, pinId } of terminals) {
      const pins = targets.get(partId) ?? new Set<string>();
      targets.set(partId, pins.add(pinId));
    }
    this.targets = targets;
  }
}

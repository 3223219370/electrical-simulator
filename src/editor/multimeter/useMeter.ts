import { useMemo } from 'react';
import { useStore, type Edge } from '@xyflow/react';
import type { PartInstance, Point } from '../../circuit/document';
import { multimeter } from '../../parts/multimeter';
import { dialAt, dialKey, Jack, MeterFunction as F } from '../../parts/multimeter/dial';
import { meterDisplay } from '../../parts/multimeter/display';
import { attachedLeads } from '../../parts/multimeter/probes';
import { useSimulationView } from '../../simulation/view';
import { useEditor } from '../store';
import type { CircuitEdge } from '../canvas/CircuitWire';
import { getPartSize, pinPlacement } from '../canvas/geometry';

const noEdges: Edge[] = [];
/** 画布中 wire 类型的边由 CircuitCanvas 填充实际布线路径。 */
function isWire(edge: Edge): edge is CircuitEdge { return edge.type === 'wire'; }
/** NCV 感应带在机身顶边左侧，位置随元件一起旋转。 */
export const sensorOffset = 25;
/** 画布距离模拟感应范围；判定用实际布线折线，与缩放等级无关。 */
function nearSegment(probe: Point, a: Point, b: Point): boolean {
  const x = Math.max(Math.min(a.x, b.x), Math.min(probe.x, Math.max(a.x, b.x)));
  const y = Math.max(Math.min(a.y, b.y), Math.min(probe.y, Math.max(a.y, b.y)));
  return Math.hypot(probe.x - x, probe.y - y) <= 42;
}
/** NCV 档才订阅几何；正在改线时等待新路径，不沿旧路径感应。 */
function useNcvTargets(id: string, enabled: boolean) {
  const edges = useStore((s) => enabled ? s.edges : noEdges);
  const position = useEditor((s) => enabled ? s.project.positions[id] : undefined);
  const angle = useEditor((s) => enabled ? s.project.rotations?.[id] ?? 0 : 0);
  return useMemo(() => {
    if (!position) return [];
    const offset = pinPlacement({ id: 'ncv', label: 'NCV', side: 'top', offset: sensorOffset }, angle, getPartSize(multimeter, angle));
    const tip = { x: position.x + offset.x, y: position.y + offset.y };
    const wires = edges.filter(isWire);
    if (wires.some(({ data }) => data?.pending || !data?.drawing)) return undefined;
    return wires.filter(({ data }) => data?.drawing?.points.some((b, i, points) =>
      i > 0 && nearSegment(tip, points[i - 1]!, b))).map(({ id: wire }) => wire);
  }, [position, angle, edges]);
}
/** 从同一档位、真实导线与求解帧派生面板和属性栏读数，无第二份仪表状态。 */
export function useMeter(part: PartInstance) {
  const stop = dialAt(part.parameters[dialKey]);
  const wires = useEditor((s) => s.project.circuit.wires);
  const transient = useEditor((s) => s.project.mode === 'transient');
  const damage = useEditor((s) => s.damage.get(part.id));
  const leads = useMemo(() => attachedLeads(wires, part.id), [wires, part.id]);
  const reading = useSimulationView((s) => s.parts[part.id]);
  const status = useSimulationView((s) => s.status);
  const failure = useSimulationView((s) => s.status === 'error' ? s.message : undefined);
  const targets = useNcvTargets(part.id, stop.fn === F.Ncv);
  const fields = useSimulationView((s) => stop.fn === F.Ncv || stop.fn === F.Live ? s.fields : undefined);
  const scanning = stop.fn === F.Ncv ? targets : leads.get(Jack.Sense) ?? [];
  let field: number | undefined;
  if (scanning && fields && (status === 'ready' || status === 'paused')) {
    field = 0;
    for (const id of scanning) {
      const strength = fields[id];
      if (strength === undefined) { field = undefined; break; }
      field = Math.max(field, strength);
    }
  }
  const error = damage ? `${damage.limitLabel}超过 ${damage.limit} A，请排除过流后在属性栏修复` : failure;
  const display = meterDisplay({ stop, reading, leads, transient, field, error });
  return { stop, display, leads, transient, status };
}

import { useId } from 'react';
import { getSmoothStepPath, Position, type Edge, type EdgeProps } from '@xyflow/react';
import { DEFAULT_WIRE_COLOR } from '../../circuit/document';
import type { Point } from '../../circuit/document';
import type { WireDrawing } from './bridges';
import { PIN_HIT_SIZE } from './geometry';
import { WireFlowArrows } from './WireFlowArrows';
import { WireDragLayer } from './WireDragLayer';
import type { WirePreview } from './useWireDrag';

/** React Flow 管理选中和点击；真实线路及电子沿同一条 SVG 路径绘制。 */
export type CircuitEdge = Edge<{
  /** 来自项目显示配置的导线颜色。 */
  color: string;
  /** 已完成的避障路径。 */
  drawing?: WireDrawing;
  /** 异步重算时可沿用仍与原端子对齐的路径。 */
  pending: boolean;
  /** 仅预览视觉走线，不写入电路。 */
  preview: (draft: WirePreview | null) => void;
  /** 本导线正在拖动的走廊。 */
  draft?: WirePreview;
}, 'wire'>;

/** 把 React Flow 命中框外沿换回端子中心，使临时连线也正确接上端子。 */
function pinCenter(x: number, y: number, side: Position): Point {
  const radius = PIN_HIT_SIZE / 2;
  if (side === Position.Left) return { x: x + radius, y };
  if (side === Position.Right) return { x: x - radius, y };
  if (side === Position.Top) return { x, y: y + radius };
  return { x, y: y - radius };
}

/** DOM 测量存在亚像素舍入；超过 1 像素才认为该端子已经移动。 */
function coincides(a: Point, b: Point) {
  return Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1;
}

/** 独立的透明命中路径提高触屏命中率，不改变线宽和跨线桥。 */
export function CircuitWire({ id, data, selected, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition }: EdgeProps<CircuitEdge>) {
  const maskId = useId();
  const source = pinCenter(sourceX, sourceY, sourcePosition), target = pinCenter(targetX, targetY, targetPosition);
  const prior = data?.drawing;
  const aligned = prior && coincides(prior.start, source) && coincides(prior.end, target);
  const drawing = data?.pending && !aligned ? undefined : prior;
  const d = drawing?.path ?? getSmoothStepPath({ sourceX: source.x, sourceY: source.y, sourcePosition,
    targetX: target.x, targetY: target.y, targetPosition, borderRadius: 8 })[0];
  const hint = data?.pending ? '正在布线' : '此线未能避障；请移开元件或删除此线';
  return <>
    {drawing?.gaps && <defs><mask id={maskId} maskUnits="userSpaceOnUse" {...drawing.bounds}>
      <rect {...drawing.bounds} fill="white" />
      <path d={drawing.gaps} fill="none" stroke="black" strokeWidth={8} />
    </mask></defs>}
    <g className={selected ? 'circuit-wire is-selected' : 'circuit-wire'} style={{ color: data?.color ?? DEFAULT_WIRE_COLOR }}
      mask={drawing?.gaps ? `url(#${maskId})` : undefined}>
      {selected && <path d={d} className="circuit-wire-halo" />}
      {drawing ? <WireFlowArrows id={id} path={drawing.path} />
        : <path d={d} className={data?.pending ? 'circuit-wire-preview' : 'circuit-wire-preview blocked'} />}
    </g>
    {data && <WireDragLayer id={id} drawing={drawing} path={d} selected={Boolean(selected)} hint={hint}
      editable={!data.pending} preview={data.preview} draft={data.draft} />}
  </>;
}

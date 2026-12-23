import { useId, useMemo } from 'react';
import type { WireDrawing } from './bridges';
import { WIRE_HIT } from './geometry';
import { midpoint, straightRuns } from './wireGuides';
import { useWireDrag, type WirePreview } from './useWireDrag';
import './wire-edit.css';

/** 导线命中层和拖柄是同一组，即使 Worker 返回了新路径也不丢失指针捕获。 */
export function WireDragLayer({ id, drawing, path, selected, editable, preview, draft, hint }: {
  /** 当前导线编号。 */ id: string;
  /** 最近的自动避障结果。 */ drawing?: WireDrawing;
  /** 透明命中路径与可见线路一致，包括圆角和线桥。 */ path: string;
  /** 仅选中时显示拖柄。 */ selected: boolean;
  /** 只从已确认的当前路线开始新手势，在途回包不改变已有手势。 */ editable: boolean;
  /** 将候选位置交给当前画布预览。 */ preview: (draft: WirePreview | null) => void;
  /** 正在操作的走廊。 */ draft?: WirePreview;
  /** 工作线程尚无路径时的提示。 */ hint: string;
}) {
  const clipId = useId();
  const hitClip = drawing?.hitClip;
  const runs = useMemo(() => editable && drawing ? straightRuns(drawing.points) : [], [drawing, editable]);
  const events = useWireDrag(id, runs, preview);
  return <g className="wire-edit-target nodrag nopan" pointerEvents="none" {...events}>
    {hitClip && <defs><clipPath id={clipId} clipPathUnits="userSpaceOnUse">
      <path d={hitClip} fill="black" />
    </clipPath></defs>}
    <g clipPath={hitClip ? `url(#${clipId})` : undefined}>
      <path d={path} fill="none" stroke="transparent" strokeWidth={WIRE_HIT.stroke} pointerEvents="stroke">
        <title>{drawing ? '拖动线段调整走线' : hint}</title>
      </path>
      {selected && !draft && runs.map((run, index) => {
        const { x, y } = midpoint(run);
        const horizontal = run.from.y === run.to.y;
        if (Math.abs(run.from.x - run.to.x) + Math.abs(run.from.y - run.to.y) < 28) return null;
        return <g key={index} className={horizontal ? 'horizontal-grip' : 'vertical-grip'}
          transform={`translate(${x} ${y}) rotate(${horizontal ? 0 : 90})`}>
          <rect x={-WIRE_HIT.gripWidth / 2} y={-WIRE_HIT.gripHeight / 2}
            width={WIRE_HIT.gripWidth} height={WIRE_HIT.gripHeight} fill="transparent" />
          <rect className="wire-grip" x={-7} y={-2.5} width={14} height={5} rx={2.5} />
        </g>;
      })}
    </g>
    {draft && <line className={draft.blocked ? 'wire-candidate blocked' : 'wire-candidate'}
      x1={draft.guide.from.x} y1={draft.guide.from.y} x2={draft.guide.to.x} y2={draft.guide.to.y} />}
  </g>;
}

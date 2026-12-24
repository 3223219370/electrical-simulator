import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { useReactFlow } from '@xyflow/react';
import type { CircuitDocument, Point, WireGuide } from '../../circuit/document';
import type { PartSize } from '../../parts/definition';
import { getPart } from '../../parts/registry';
import { useEditor } from '../store';
import { getPartSize } from './geometry';
import { guideObstructed, nearestRun, offsetGuide, prepareGuide } from './wireGuides';

/** 拖动只预览一个文档中的一根线；若同时换了项目，旧预览不能写回。 */
export interface WirePreview {
  /** 按下时对应的不可变文档。 */
  base: CircuitDocument;
  /** 目标导线。 */
  id: string;
  /** 当前想移动到的位置。 */
  guide: WireGuide;
  /** 该线所有预览约束（包括未移动的段）。 */
  guides: WireGuide[];
  /** 走廊被元件占用，松手应放弃。 */
  blocked: boolean;
  /** 松手后等待这一批路径实际计算成功。 */
  released?: boolean;
}

/** 一次手势以按下时的几何为基准，不随异步重布线结果改变抓取对象。 */
interface ActiveDrag {
  /** 唯一接管的指针。 */
  pointer: number;
  /** 用于释放捕获的稳定 SVG 图层。 */
  target: SVGGElement;
  /** 起始文档。 */
  base: CircuitDocument;
  /** 按下处的画布坐标。 */
  origin: Point;
  /** 冻结的其他约束和线段中部。 */
  edit: ReturnType<typeof prepareGuide>;
  /** 一次手势只读取一次障碍物集合。 */
  obstacles: (Point & PartSize)[];
  /** 已画出的偏移量，吸附在同一格时不重排。 */
  delta: number;
  /** 同一格位置松手时复用已提交给路由器的候选对象。 */
  draft: WirePreview | null;
  /** 仅本次手势拥有的外部监听。 */
  unsubscribe: () => void;
}

/** 把指针转成布局预览；松手仅提交一次，取消、窗口失焦或卸载均抛弃预览。 */
export function useWireDrag(id: string, runs: WireGuide[], preview: (draft: WirePreview | null) => void) {
  const { screenToFlowPosition } = useReactFlow();
  const active = useRef<ActiveDrag | null>(null);

  const cancel = useCallback(() => {
    const drag = active.current;
    if (!drag) return;
    active.current = null;
    drag.unsubscribe();
    if (drag.target.hasPointerCapture(drag.pointer)) drag.target.releasePointerCapture(drag.pointer);
    preview(null);
  }, [preview]);
  useEffect(() => cancel, [id, cancel]);

  /** 先选择目标，再冻结其当前路由及变换坐标。 */
  function down(event: ReactPointerEvent<SVGGElement>) {
    if (!event.isPrimary || event.button !== 0 || !runs.length || active.current) return;
    const origin = screenToFlowPosition({ x: event.clientX, y: event.clientY }, { snapToGrid: false });
    const index = nearestRun(runs, origin);
    if (index < 0) return;
    const { project, selectWire } = useEditor.getState();
    const saved = project.wireGuides && Object.hasOwn(project.wireGuides, id) ? project.wireGuides[id]! : [];
    event.stopPropagation();
    event.preventDefault();
    selectWire(id);
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const escape = (key: KeyboardEvent) => { if (key.key === 'Escape') cancel(); };
    window.addEventListener('blur', cancel);
    window.addEventListener('keydown', escape);
    const stop = useEditor.subscribe((next) => { if (next.project !== project || next.selectedWireId !== id) cancel(); });
    active.current = { pointer: event.pointerId, target, base: project, origin,
      obstacles: project.circuit.parts.map((part) => ({
        ...project.positions[part.id]!, ...getPartSize(getPart(part.type), project.rotations?.[part.id]),
      })),
      edit: prepareGuide(runs, index, saved), delta: 0, draft: null,
      unsubscribe: () => { stop(); window.removeEventListener('blur', cancel); window.removeEventListener('keydown', escape); } };
  }

  /** 判断当前法向位移，只在非零的网格偏移下产生有效候选。 */
  function candidate(event: ReactPointerEvent<SVGGElement>, drag: ActiveDrag) {
    const point = screenToFlowPosition({ x: event.clientX, y: event.clientY }, { snapToGrid: false });
    const { middle, before, after } = drag.edit;
    const shift = middle.from.y === middle.to.y ? point.y - drag.origin.y : point.x - drag.origin.x;
    const delta = Math.round(shift / 6) * 6;
    if (delta === drag.delta) return { delta, draft: drag.draft };
    if (!delta) return { delta, draft: null };
    const guide = offsetGuide(middle, delta);
    const draft: WirePreview = { base: drag.base, id, guide, guides: [...before, guide, ...after], blocked: guideObstructed(guide, drag.obstacles) };
    return { delta, draft };
  }

  /** 指针移动仅反馈给当前画布，不写入存档或仿真。 */
  function move(event: ReactPointerEvent<SVGGElement>) {
    const drag = active.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    event.stopPropagation();
    const { delta, draft } = candidate(event, drag);
    if (delta === drag.delta) return;
    drag.delta = delta;
    drag.draft = draft;
    preview(draft);
  }

  /** 只接受当前指针、同一文档中的合法位置。 */
  function finish(event: ReactPointerEvent<SVGGElement>, commit: boolean) {
    const drag = active.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    event.stopPropagation();
    const draft = commit ? candidate(event, drag).draft : null;
    cancel();
    if (draft && !draft.blocked && useEditor.getState().project === drag.base) preview({ ...draft, released: true });
  }
  return {
    onPointerDown: down, onPointerMove: move,
    onPointerUp: (e: ReactPointerEvent<SVGGElement>) => finish(e, true),
    onPointerCancel: (e: ReactPointerEvent<SVGGElement>) => finish(e, false),
    onLostPointerCapture: (e: ReactPointerEvent<SVGGElement>) => finish(e, false),
  };
}

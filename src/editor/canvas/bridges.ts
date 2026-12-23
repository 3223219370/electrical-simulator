import type { Point } from '../../circuit/document';
import type { Rect } from '@xyflow/react';
import { WIRE_HIT } from './geometry';
import { straightRuns, wireClearance } from './wireGuides';

/** 同一条连续路径也用于粒子动画；下穿处的局部遮罩不改变粒子相位。 */
export interface WireDrawing {
  /** 路由器的原始正交顶点，按 from → to 排列；拖动读取此数组，不反解析 SVG。 */
  points: Point[];
  /** 含圆角和水平跨线拱的连续 SVG 路径，方向同 points。 */
  path: string;
  /** 需要在下穿线上擦去的短线段，避免受 SVG 边的绘制次序影响。 */
  gaps: string;
  /** SVG clipPath 的有效命中区域；只有下穿线才需要裁掉缺口。 */
  hitClip?: string;
  /** 用户坐标系的遮罩范围；直线宽/高可能为零，需保留描边余量。 */
  bounds: Rect;
  /** 用于在异步重算期间判断是否仍与当前锚点相连。 */
  start: Point;
  /** 原路径终点。 */
  end: Point;
}

/** 横、竖段共享同一交点的空间预算，拱与缺口不会各自占用同一个转角。 */
interface Crossing extends Point {
  /** 最终拱半径，受相邻交点和折点的距离约束。 */
  radius: number;
  /** 下穿缺口在交点上方最多可占用的距离。 */
  above: number;
  /** 下穿缺口在交点下方最多可占用的距离。 */
  below: number;
}

/** 下穿缺口的纵向范围来自可见遮罩；横向须覆盖透明命中线和旋转后的拖柄。 */
interface Underpass {
  /** 下穿竖线的中心横坐标。 */
  x: number;
  /** 可见缺口起点。 */
  top: number;
  /** 可见缺口终点。 */
  bottom: number;
}

/** 两个实际转折点之间的直段；仅绘制时合并同向共线点。 */
interface Segment {
  /** 逻辑导线编号。 */
  id: string;
  /** 路径方向起点。 */
  a: Point;
  /** 路径方向终点。 */
  b: Point;
  /** 沿此轴从起点走向终点。 */
  axis: 'x' | 'y';
  /** 此段交点按轴坐标去重，绘制前排成行进顺序。 */
  crossings: Map<number, Crossing>;
  /** 靠起点可用的圆角距离。 */
  startRoom: number;
  /** 靠终点可用的圆角距离。 */
  endRoom: number;
}

/** 只使用路由净距的一半做圆角，为描边和选择光晕留空间。 */
const CORNER_RADIUS = wireClearance / 2;
const BRIDGE_RADIUS = Math.min(5, CORNER_RADIUS);

/** 构造允许命中的列片；同一列的重叠缺口取并集，避免重叠区因奇偶相消又可点击。 */
function makeHitClip(bounds: Rect, gaps: Underpass[]): string | undefined {
  if (!gaps.length) return undefined;
  const half = Math.max(WIRE_HIT.stroke, WIRE_HIT.gripWidth, WIRE_HIT.gripHeight) / 2 + 1;
  const top = bounds.y - half, bottom = bounds.y + bounds.height + half;
  const events = gaps.flatMap((gap) => [
    { x: gap.x - half, gap, enter: true }, { x: gap.x + half, gap, enter: false },
  ]).sort((a, b) => a.x - b.x);
  const active = new Set<Underpass>(), path: string[] = [];
  let left = bounds.x - half;

  /** 只输出空白区以外的矩形；原生 SVG 裁剪自动作用于子元素的指针命中。 */
  function emitColumn(right: number) {
    if (right <= left) return;
    let y = top;
    for (const cut of [...active].sort((a, b) => a.top - b.top)) {
      if (y < cut.top) path.push(`M ${left} ${y} H ${right} V ${cut.top} H ${left} Z`);
      y = Math.max(y, cut.bottom);
    }
    if (y < bottom) path.push(`M ${left} ${y} H ${right} V ${bottom} H ${left} Z`);
    left = right;
  }
  for (const { x, gap, enter } of events) {
    emitColumn(x);
    if (enter) active.add(gap); else active.delete(gap);
  }
  emitColumn(bounds.x + bounds.width + half);
  return path.join(' ');
}

/** 只有两个线段的内部横穿才是桥；相同几何端点本身不会创建电气节点。 */
function inside(value: number, a: number, b: number) {
  return value > Math.min(a, b) && value < Math.max(a, b);
}

/** 按 x 从左向右扫描，只与当前横跨这一列的水平段判交；端点的相触不产生桥。 */
function markCrossings(horizontal: Segment[], vertical: Segment[]) {
  const exits = horizontal.slice().sort((u, v) => Math.max(u.a.x, u.b.x) - Math.max(v.a.x, v.b.x));
  horizontal.sort((u, v) => Math.min(u.a.x, u.b.x) - Math.min(v.a.x, v.b.x));
  vertical.sort((u, v) => u.a.x - v.a.x);
  const active = new Set<Segment>();
  let enter = 0, leave = 0;
  for (const v of vertical) {
    const x = v.a.x;
    while (enter < horizontal.length) {
      const h = horizontal[enter]!;
      if (Math.min(h.a.x, h.b.x) >= x) break;
      active.add(h); enter++;
    }
    while (leave < exits.length) {
      const h = exits[leave]!;
      if (Math.max(h.a.x, h.b.x) > x) break;
      active.delete(h); leave++;
    }
    for (const h of active) {
      const y = h.a.y;
      if (h.id === v.id || !inside(y, v.a.y, v.b.y)) continue;
      const crossing = h.crossings.get(x) ?? v.crossings.get(y) ?? { x, y, radius: BRIDGE_RADIUS, above: BRIDGE_RADIUS + 2, below: 1 };
      h.crossings.set(x, crossing); v.crossings.set(y, crossing);
    }
  }
}

/** 每个间隔最多各分三分之一给两端的圆角/桥，所以极短的直段也始终有剩余。 */
function reserveRoom(segment: Segment) {
  const { a, b, axis } = segment;
  const start = a[axis], end = b[axis], sign = Math.sign(end - start);
  const ordered = [...segment.crossings].sort(([u], [v]) => sign * (u - v));
  segment.crossings = new Map(ordered);
  segment.startRoom = Math.abs((ordered[0]?.[0] ?? end) - start) / 3;
  segment.endRoom = Math.abs(end - (ordered.at(-1)?.[0] ?? start)) / 3;
  ordered.forEach(([at, crossing], i) => {
    const before = Math.abs(at - (ordered[i - 1]?.[0] ?? start)) / 3;
    const after = Math.abs(at - (ordered[i + 1]?.[0] ?? end)) / 3;
    crossing.radius = Math.min(crossing.radius, before, after);
    if (axis === 'y') {
      crossing.above = Math.min(crossing.above, sign > 0 ? before : after);
      crossing.below = Math.min(crossing.below, sign > 0 ? after : before);
      // 密集交点也给拱顶留一截可见缺口，避免竖线端头碰到拱顶。
      crossing.radius = Math.min(crossing.radius, 0.75 * crossing.above);
    }
  });
}

/** 圆角在相邻两直段的切点之间转 90°，保持路径连续并保留原起终点。 */
function cornerCommand(segment: Segment, next?: Segment): string {
  const { a, b } = segment;
  if (!next || next.axis === segment.axis) return `L ${b.x} ${b.y}`;
  const r = Math.min(CORNER_RADIUS, segment.endRoom, next.startRoom);
  const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
  const nx = Math.sign(next.b.x - b.x), ny = Math.sign(next.b.y - b.y);
  const sweep = dx * ny - dy * nx > 0 ? 1 : 0;
  return `L ${b.x - dx * r} ${b.y - dy * r} A ${r} ${r} 0 0 ${sweep} ${b.x + nx * r} ${b.y + ny * r}`;
}

/** 从同一批交点生成上穿路径与下穿缺口；随后的圆角使用之前分配的空间。 */
function drawWire(points: Point[], segments: Segment[]): WireDrawing {
  const start = points[0]!, end = points[points.length - 1]!;
  const commands = [`M ${start.x} ${start.y}`], gaps: Underpass[] = [];
  let left = start.x, right = start.x, top = start.y, bottom = start.y;
  segments.forEach((segment, i) => {
    const { a, b, axis, crossings } = segment;
    for (const { x, y, radius: r, above, below } of crossings.values()) {
      if (axis === 'y') {
        gaps.push({ x, top: y - Math.min(above, r + 2), bottom: y + below });
      } else {
        const east = b.x > a.x, step = east ? r : -r;
        commands.push(`L ${x - step} ${y} A ${r} ${r} 0 0 ${east ? 1 : 0} ${x + step} ${y}`);
      }
    }
    commands.push(cornerCommand(segment, segments[i + 1]));
    left = Math.min(left, b.x); right = Math.max(right, b.x);
    top = Math.min(top, b.y); bottom = Math.max(bottom, b.y);
  });
  const bounds = { x: left - 9, y: top - 9, width: right - left + 18, height: bottom - top + 18 };
  const visibleGaps = gaps.map((g) => `M ${g.x} ${g.top} V ${g.bottom}`).join(' ');
  return { points, path: commands.join(' '), gaps: visibleGaps, hitClip: makeHitClip(bounds, gaps), bounds, start, end };
}

/** 给完整网络确定上下穿关系；无论哪条线被选中或提高层级，都不会被误画为连接点。 */
export function drawBridges(routes: ReadonlyMap<string, Point[]>): Map<string, WireDrawing> {
  const horizontal: Segment[] = [], vertical: Segment[] = [];
  const lines = new Map<string, Segment[]>();
  for (const [id, points] of routes) {
    // 拖柄与绘图使用同一份直段定义；返回的 points 仍是未合并的原始顶点。
    const segments = straightRuns(points).map<Segment>(({ from: a, to: b }) => ({
      id, a, b, axis: a.y === b.y ? 'x' : 'y', crossings: new Map(), startRoom: 0, endRoom: 0,
    }));
    for (const s of segments) (s.axis === 'x' ? horizontal : vertical).push(s);
    if (segments.length) lines.set(id, segments);
  }
  markCrossings(horizontal, vertical);
  for (const segments of lines.values()) for (const segment of segments) reserveRoom(segment);
  return new Map(Array.from(lines, ([id, segments]) => [id, drawWire(routes.get(id)!, segments)]));
}

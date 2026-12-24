import type { Point, WireGuide } from '../../circuit/document';
import type { PartSize } from '../../parts/definition';

/** 与 libavoid 的元件避让边距相同，手动线段也不能穿过这片区域。 */
export const wireClearance = 12;

/** 判断整段走廊与元件外框的交叠，而非仅检查鼠标或一个端点。 */
export function guideObstructed({ from, to }: WireGuide, obstacles: readonly (Point & PartSize)[]): boolean {
  const left = Math.min(from.x, to.x), right = Math.max(from.x, to.x);
  const top = Math.min(from.y, to.y), bottom = Math.max(from.y, to.y);
  return obstacles.some(({ x, y, width, height }) =>
    right > x - wireClearance && left < x + width + wireClearance &&
    bottom > y - wireClearance && top < y + height + wireClearance);
}

/** 沿同一方向的共线碎段合并成一个可抓取的线段；转角、掉头、接线顺序不变。 */
export function straightRuns(points: readonly Point[]): WireGuide[] {
  const runs: WireGuide[] = [];
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]!, to = points[i]!;
    const dx = Math.sign(to.x - from.x), dy = Math.sign(to.y - from.y);
    if (!dx && !dy) continue;
    const previous = runs.at(-1);
    if (previous && dx === Math.sign(previous.to.x - previous.from.x) && dy === Math.sign(previous.to.y - previous.from.y)) {
      previous.to = to;
    } else {
      runs.push({ from, to });
    }
  }
  return runs;
}

/** 返回可用线段中离指定点最近的一段；编辑已有走廊时优先匹配同向段。 */
export function nearestRun(runs: readonly WireGuide[], point: Point, horizontal?: boolean): number {
  let best = -1, distance = Infinity;
  for (const [i, { from, to }] of runs.entries()) {
    if (horizontal !== undefined && horizontal !== (from.y === to.y)) continue;
    const x = Math.max(Math.min(from.x, to.x), Math.min(Math.max(from.x, to.x), point.x));
    const y = Math.max(Math.min(from.y, to.y), Math.min(Math.max(from.y, to.y), point.y));
    const squared = (x - point.x) ** 2 + (y - point.y) ** 2;
    if (squared < distance) { best = i; distance = squared; }
  }
  return best;
}

/** 走廊中点也是选中时拖柄的位置。 */
export function midpoint({ from, to }: WireGuide): Point {
  return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
}

/** 容许路由坐标的浮点误差；被绕开的旧检查点不能误算为所在直段的一部分。 */
function containsPoint(run: WireGuide, point: Point): boolean {
  return point.x >= Math.min(run.from.x, run.to.x) - 0.01 && point.x <= Math.max(run.from.x, run.to.x) + 0.01
    && point.y >= Math.min(run.from.y, run.to.y) - 0.01 && point.y <= Math.max(run.from.y, run.to.y) + 0.01;
}

/** 固定住一段线的内部，首尾留给路由器接回原引脚，原本只有一段的直线同样可以改道。 */
export function prepareGuide(runs: WireGuide[], index: number, saved: readonly WireGuide[]) {
  const run = runs[index]!;
  const dx = run.to.x - run.from.x, dy = run.to.y - run.from.y;
  const length = Math.abs(dx) + Math.abs(dy);
  // 两个端子净距之间哪怕只剩一小段，也把两个检查点都放进那段可用空间。
  const usable = length - 2 * wireClearance;
  const inset = (usable > 0 ? wireClearance + Math.min(4, usable / 4) : length / 3) / length;
  const middle: WireGuide = {
    from: { x: run.from.x + dx * inset, y: run.from.y + dy * inset },
    to: { x: run.to.x - dx * inset, y: run.to.y - dy * inset },
  };
  const before: WireGuide[] = [], after: WireGuide[] = [], matched: WireGuide[] = [];
  for (const guide of saved) {
    const center = midpoint(guide);
    const segment = nearestRun(runs, center, guide.from.y === guide.to.y);
    if (segment === index && containsPoint(run, guide.from) && containsPoint(run, guide.to)) {
      matched.push(guide);
      continue;
    }
    if (segment <= index) before.push(guide);
    else after.push(guide);
  }
  // 再次拖动已经固定的直段时，只平移原有走廊，不重复缩短两端。
  const pinned = matched.length ? { from: matched[0]!.from, to: matched.at(-1)!.to } : middle;
  return { middle: pinned, before, after };
}

/** 横段改 y，竖段改 x；不修改原始端点对象。 */
export function offsetGuide(guide: WireGuide, delta: number): WireGuide {
  const horizontal = guide.from.y === guide.to.y;
  const x = horizontal ? 0 : delta, y = horizontal ? delta : 0;
  return { from: { x: guide.from.x + x, y: guide.from.y + y }, to: { x: guide.to.x + x, y: guide.to.y + y } };
}

/** libavoid 可能跳过不可达检查点。只有按指定方向和顺序完整穿过走廊，才可提交。 */
export function followsGuides(points: readonly Point[], guides: readonly WireGuide[]): boolean {
  if (!guides.length) return true;
  const runs = straightRuns(points);
  let index = 0, previousEnd = -Infinity;
  for (const guide of guides) {
    let found = false;
    while (index < runs.length) {
      const run = runs[index]!;
      const axis = run.from.x === run.to.x ? 'y' : 'x';
      const sign = Math.sign(run.to[axis] - run.from[axis]);
      const from = sign * (guide.from[axis] - run.from[axis]), to = sign * (guide.to[axis] - run.from[axis]);
      if (containsPoint(run, guide.from) && containsPoint(run, guide.to) && to > from && from >= previousEnd - 0.01) {
        found = true;
        previousEnd = to;
        break;
      }
      index++;
      previousEnd = -Infinity;
    }
    if (!found) return false;
  }
  return true;
}

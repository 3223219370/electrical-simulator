import { AvoidLib, type PinEnd } from 'libavoid-js';
// 此包的 exports 仅开放 JS 入口；由 Vite 显式打包本地 WASM，避免预构建后相对路径失效。
import wasmUrl from '../../../node_modules/libavoid-js/dist/libavoid.wasm?url';
import type { Point } from '../../circuit/document';
import { PART_SIZE } from './geometry';
import { drawBridges } from './bridges';
import type { RoutingReply, RoutingScene } from './routeScene';
import { followsGuides, guideObstructed, wireClearance } from './wireGuides';

/** 每个工作线程只初始化一次 WASM；模块不会在页面渲染时创建。 */
let loading: Promise<void> | undefined;

/** 在一个事务内同时排布所有连线，使 libavoid 可以重排共享走廊中的平行线段。 */
function route(scene: RoutingScene): RoutingReply {
  const avoid = AvoidLib.getInstance();
  const router = new avoid.Router(avoid.RouterFlag.OrthogonalRouting);
  try {
    const parameter = avoid.RoutingParameter, option = avoid.RoutingOption;
    router.setRoutingParameter(parameter.shapeBufferDistance, wireClearance);
    router.setRoutingParameter(parameter.idealNudgingDistance, 9);
    router.setRoutingParameter(parameter.segmentPenalty, 20);
    router.setRoutingParameter(parameter.crossingPenalty, 45);
    router.setRoutingParameter(parameter.fixedSharedPathPenalty, 70);
    router.setRoutingOption(option.nudgeSharedPathsWithCommonEndPoint, true);
    router.setRoutingOption(option.nudgeOrthogonalTouchingColinearSegments, true);
    router.setRoutingOption(option.penaliseOrthogonalSharedPathsAtConnEnds, true);
    const flags = avoid.ConnDirFlag;
    const directions = { left: flags.ConnDirLeft, right: flags.ConnDirRight, top: flags.ConnDirUp, bottom: flags.ConnDirDown };
    const ends = new Map<string, PinEnd>();
    for (const { x, y, pins } of scene.shapes) {
      const shape = router.addShape({ x, y, ...PART_SIZE });
      pins.forEach((pin, i) => {
        const classId = i + 1;
        shape.addPin({ classId, x: pin.x, y: pin.y, proportional: false, directions: directions[pin.side] }).setExclusive(false);
        ends.set(pin.key, { shape, pin: classId });
      });
    }
    let obstructed = 0;
    const connectors = scene.wires.map(({ id, from, to }) => {
      const start = ends.get(from), finish = ends.get(to);
      if (!start || !finish) throw new Error('导线缺少对应的端子：' + id);
      const conn = router.addConnector(start, finish);
      const saved = scene.guides && Object.hasOwn(scene.guides, id) ? scene.guides[id]! : [];
      // 元件移到旧走廊上时优先避障；暂时跳过约束，不破坏文件内保存的位置。
      const guides = saved.filter((guide) => !guideObstructed(guide, scene.shapes));
      obstructed += saved.length - guides.length;
      if (guides.length) {
        const checkpoints = guides.flatMap((guide) => {
          const axis = guide.from.y === guide.to.y
            ? flags.ConnDirLeft | flags.ConnDirRight : flags.ConnDirUp | flags.ConnDirDown;
          return [{ ...guide.from, departure: axis }, { ...guide.to, arrival: axis }];
        });
        conn.setRoutingCheckpoints(checkpoints);
      }
      return { id, conn, guides };
    });
    router.processTransaction();
    const routes = new Map<string, Point[]>();
    for (const { id, conn, guides } of connectors) {
      const points = conn.displayRoute();
      if (points.length < 2 || !conn.hasValidRoute() || conn.hasCrossingObstacles()) continue;
      if (!followsGuides(points, guides)) continue;
      routes.set(id, points.map(({ x, y }) => ({ x, y })));
    }
    const missing = connectors.length - routes.size;
    const messages: string[] = [];
    if (missing) messages.push(`${missing} 条导线无法避障，已用虚线标出。可移开元件或恢复自动布线。`);
    if (obstructed) messages.push(`${obstructed} 处手动线段被元件挡住，已临时自动绕行。`);
    return { drawings: drawBridges(routes), message: messages.join(' ') };
  } finally {
    router.delete();
  }
}

self.onmessage = async ({ data }: MessageEvent<RoutingScene>) => {
  try {
    loading ??= AvoidLib.load(wasmUrl);
    await loading;
    self.postMessage(route(data));
  } catch (cause) {
    if (!AvoidLib.avoidLib) loading = undefined;
    const detail = cause instanceof Error ? cause.message : String(cause);
    self.postMessage({ drawings: new Map(), message: '布线失败：' + detail } satisfies RoutingReply);
  }
};

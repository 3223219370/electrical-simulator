import { terminalKey, type Circuit, type Point, type WireGuide } from '../../circuit/document';
import type { PartSize } from '../../parts/definition';
import { getPart } from '../../parts/registry';
import { getPartSize, pinPlacement, type PinPlacement } from './geometry';
import type { WireDrawing } from './bridges';

/** 工作线程只接收绘图几何，不复制符号组件、参数或仿真结果。 */
export interface RoutingShape extends Point, PartSize {
  /** 元件实例编号。 */
  id: string;
  /** 每个方向锚点用领域端子的稳定键索引。 */
  pins: (PinPlacement & { /** 元件和端子的组合键。 */ key: string })[];
}

/** 布线请求；线序即存档序，起终点方向与有符号电流一致。 */
export interface RoutingScene {
  /** 所有元件都是障碍物，包括没有接线的元件。 */
  shapes: RoutingShape[];
  /** 已编码端点，仅传输稳定键；路由线程不需要项目校验或注册表。 */
  wires: { /** 导线编号。 */ id: string; /** 起点键。 */ from: string; /** 终点键。 */ to: string }[];
  /** 当前文档的手动约束，拖动中可以临时覆盖其中一根线。 */
  guides?: Record<string, WireGuide[]>;
}

/** 只返回真实可布出的折线；失败时返回可展示的诊断。 */
export interface RoutingReply {
  /** 按导线 ID 索引、由 from 到 to 的路径；已在工作线程内计算完跨线桥。 */
  drawings: Map<string, WireDrawing>;
  /** 布线受阻或工作线程错误，空串表示正常。 */
  message: string;
}

/** 将坐标、旋转和注册端子换算为路由器与画布共用的端点。 */
export function makeShapes(partTypes: ReadonlyMap<string, string>, positions: Record<string, Point>, rotations?: Record<string, number>): RoutingShape[] {
  return Array.from(partTypes, ([id, type]) => {
    const definition = getPart(type), size = getPartSize(definition, rotations?.[id]);
    return {
      id, ...positions[id]!, ...size,
      pins: definition.pins.map((pin) => ({
        key: terminalKey({ partId: id, pinId: pin.id }), ...pinPlacement(pin, rotations?.[id] ?? 0, size),
      })),
    };
  });
}

/** 在拓扑变化时编码一次；拖动坐标变化可复用同一组端点。 */
export function makeConnections(wires: Circuit['wires']): RoutingScene['wires'] {
  return wires.map(({ id, from, to }) => ({ id, from: terminalKey(from), to: terminalKey(to) }));
}

/** 视口范围从元件和导线共同计算，以免外围折线被裁掉。 */
export function drawingBounds(shapes: RoutingShape[], drawings: ReadonlyMap<string, WireDrawing>) {
  if (!shapes.length) return null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  /** 把一个绘图点并入外框，不依赖 DOM 尺寸或当前缩放。 */
  function include(x: number, y: number) {
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  for (const shape of shapes) {
    include(shape.x, shape.y);
    include(shape.x + shape.width, shape.y + shape.height);
  }
  for (const { bounds } of drawings.values()) {
    include(bounds.x, bounds.y);
    include(bounds.x + bounds.width, bounds.y + bounds.height);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

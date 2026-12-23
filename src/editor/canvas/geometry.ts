import type { Point } from '../../circuit/document';
import type { PinDefinition } from '../../parts/definition';

/** 布局、节点、端子与避障共同使用的外框；坐标原点始终是左上角。 */
export const PART_SIZE = { width: 144, height: 88 } as const;
/** 命中范围大于可见端子；React Flow 原生边坐标位于命中框的外缘。 */
export const PIN_HIT_SIZE = 18;
/** 导线和线段拖柄的实际点击尺寸，生成跨线命中缺口时也使用同一组值。 */
export const WIRE_HIT = { stroke: 17, gripWidth: 22, gripHeight: 20 } as const;

/** 相对节点左上角的端子中心及其出线方向。 */
export interface PinPlacement extends Point {
  /** 顺时针旋转后的外法线方向。 */
  side: PinDefinition['side'];
}

/** 矩形归一化坐标系内旋转端子，使非居中端子的偏移也随方向正确翻转。 */
export function pinPlacement(pin: PinDefinition, rotation: number): PinPlacement {
  const offset = (pin.offset ?? 50) / 100;
  const sides = ['top', 'right', 'bottom', 'left'] as const;
  const initialSide = sides.indexOf(pin.side);
  const turns = ((rotation / 90) % 4 + 4) % 4;
  const side = sides[(initialSide + turns) % 4]!;
  const onVerticalEdge = pin.side === 'left' || pin.side === 'right';
  let x = onVerticalEdge ? Number(pin.side === 'right') : offset;
  let y = onVerticalEdge ? offset : Number(pin.side === 'bottom');
  for (let turn = 0; turn < turns; turn++) [x, y] = [1 - y, x];
  return { side, x: x * PART_SIZE.width, y: y * PART_SIZE.height };
}

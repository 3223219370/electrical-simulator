import { Handle, Position } from '@xyflow/react';
import type { PinDefinition } from '../../parts/definition';
import { PART_SIZE, PIN_HIT_SIZE, pinPlacement } from './geometry';

/** 图形相对完整节点的尺寸；各方向保持相同符号尺寸。 */
export const GLYPH_SIZE = { width: 84, height: 28 } as const;
const positions = { left: Position.Left, right: Position.Right, top: Position.Top, bottom: Position.Bottom };

/** 端子图层只依赖注册定义、方向与实际端子接线数。 */
interface TerminalProps {
  /** 稳定的逻辑端子。 */
  pins: readonly PinDefinition[];
  /** 顺时针角度。 */
  rotation: number;
  /** 多引脚图形的绘图区高度，引线和符号使用同一个值。 */
  glyphHeight: number;
  /** 至少接入两条导线的 pinId。 */
  sharedPins?: ReadonlySet<string>;
}

/** 从符号边缘接到真正的交互锚点；画线和拖线命中位置与避障端口使用同一坐标。 */
export function PartTerminals({ pins, rotation, glyphHeight, sharedPins }: TerminalProps) {
  const sideways = rotation % 180 !== 0;
  const width = sideways ? glyphHeight : GLYPH_SIZE.width;
  const height = sideways ? GLYPH_SIZE.width : glyphHeight;
  const placed = pins.map((pin) => ({ pin, ...pinPlacement(pin, rotation) }));
  return <>
    <svg className="circuit-pin-leads" width={PART_SIZE.width} height={PART_SIZE.height}>
      {placed.map(({ pin, side, x, y }) => {
        const endX = PART_SIZE.width / 2 + (x / PART_SIZE.width - 0.5) * width;
        const endY = PART_SIZE.height / 2 + (y / PART_SIZE.height - 0.5) * height;
        const vertical = side === 'top' || side === 'bottom';
        const turn = vertical ? `V ${(y + endY) / 2} H ${endX} V ${endY}` : `H ${(x + endX) / 2} V ${endY} H ${endX}`;
        return <path key={pin.id} d={`M ${x} ${y} ${turn}`} />;
      })}
    </svg>
    {placed.map(({ pin, side, x, y }) => <Handle key={pin.id} id={pin.id} title={pin.label}
      type="source" position={positions[side]} className={sharedPins?.has(pin.id) ? 'circuit-pin shared' : 'circuit-pin'}
      style={{ width: PIN_HIT_SIZE, height: PIN_HIT_SIZE, left: x, top: y, right: 'auto', bottom: 'auto', transform: 'translate(-50%, -50%)' }} />)}
    {pins.length > 2 && placed.map(({ pin, side, x, y }) => <span key={`label:${pin.id}`} className="circuit-pin-label"
      data-side={side} style={{ left: x, top: y }}>{pin.id.toUpperCase()}</span>)}
  </>;
}

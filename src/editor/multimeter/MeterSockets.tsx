import { Handle, Position } from '@xyflow/react';
import { multimeter } from '../../parts/multimeter';
import { Jack } from '../../parts/multimeter/dial';
import { meterPins } from '../../parts/multimeter/model';
import { getPartSize, pinPlacement, PIN_HIT_SIZE } from '../canvas/geometry';

const positions = { left: Position.Left, right: Position.Right, top: Position.Top, bottom: Position.Bottom };
/** 插孔本身就是 React Flow 接线点；布线器、旋转锚点和拖线命中共用坐标。 */
export function MeterSockets({ angle, leads, errorPins }: {
  /** 元件旋转角度。 */ angle: number;
  /** 每个插孔实际连入的导线。 */ leads: ReadonlyMap<string, string[]>;
  /** 当前错误所涉及的表笔插孔。 */ errorPins?: ReadonlySet<string>;
}) {
  return <>{meterPins.map((pin) => {
    const { x, y, side } = pinPlacement(pin, angle, getPartSize(multimeter, angle));
    let kind = pin.side === 'top' ? 'socket' : 'red';
    if (pin.id === Jack.Com) kind = 'common';
    return <Handle key={pin.id} type="source" id={pin.id} position={positions[side]} title={`${pin.label} · 拖动接线`}
      data-wiring-error={errorPins?.has(pin.id) || undefined}
      className={`mm-jack ${kind}${leads.has(pin.id) ? ' plugged' : ''}`}
      style={{ left: x, top: y, right: 'auto', bottom: 'auto', transform: 'translate(-50%, -50%)', width: PIN_HIT_SIZE, height: PIN_HIT_SIZE }} />;
  })}</>;
}

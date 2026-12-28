import type { CSSProperties } from 'react';
import type { PartPresentation } from '../../parts/definition';
import { formatReadingParts } from '../measurements/units';

/** 符号式仪表的画布读数；仅在有采样时占用符号两侧的留白。 */
export function InstrumentFace({ id, name, measurement, state }: {
  /** 画布上的仪表编号。 */ id: string;
  /** 仪表名称。 */ name: string;
  /** 由仪表模型选定的直流读数或有效值。 */ measurement: NonNullable<PartPresentation['measurement']>;
  /** 灵敏电流计等仪器的当前状态。 */ state?: string;
}) {
  const { text, unit } = formatReadingParts(measurement.value, measurement.unit);
  return <div className="instrument-face">
    <div className="instrument-face-row">
      <strong className="instrument-id">{id}</strong>
      <div className="instrument-display">
        <span className="instrument-digits"><b style={{ '--digits': text.length } as CSSProperties}>{text}</b></span>
        {unit && <small>{unit}</small>}
      </div>
    </div>
    <div className="instrument-face-row instrument-caption"><span>{name}</span><span>{state ?? measurement.label}</span></div>
  </div>;
}

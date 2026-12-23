import { formatReading } from '../measurements/units';
import { useSimulationView } from '../../simulation/view';

/** 单项仪表读数；未求解时显示空值而非零。 */
function Meter({ label, value, unit, note }: {
  /** 测量量名称。 */ label: string;
  /** 以基本单位给出的读数。 */ value?: number;
  /** 基本单位。 */ unit: string;
  /** 可选的读数说明。 */ note?: string;
}) {
  return <div className="meter"><dt>{label}</dt><dd>{value === undefined ? '—' : formatReading(value, unit)}</dd>
    {note && <small>{note}</small>}</div>;
}

/** 从同一求解帧读取瞬时量；有效值和有功功率只能使用真实时间窗口统计。 */
export function Readings({ id, transient, reference }: {
  /** 元件实例。 */ id: string;
  /** 是否展示时域统计。 */ transient: boolean;
  /** 单脚地符号只报告参考电位。 */ reference: boolean;
}) {
  const reading = useSimulationView((s) => s.parts[id]);
  if (reference) return <dl className="meter-grid">
    <Meter label="参考电位" value={0} unit="V" note="电位基准" />
    <Meter label="流入地端" value={reading?.current} unit="A" />
  </dl>;
  return <dl className="meter-grid">
    <Meter label={transient ? '瞬时电压' : '两端电压'} value={reading?.voltage} unit="V" />
    <Meter label={transient ? '瞬时电流' : '支路电流'} value={reading?.current} unit="A" />
    <Meter label={transient ? '瞬时功率' : '有功功率'} value={reading?.power} unit="W"
      note={reading && reading.power < 0 ? '向电路供能' : undefined} />
    {transient && <>
      <Meter label="平均有功功率" value={reading?.meanPower} unit="W" />
      <Meter label="电压有效值" value={reading?.voltageRms} unit="V" />
      <Meter label="电流有效值" value={reading?.currentRms} unit="A" />
    </>}
  </dl>;
}

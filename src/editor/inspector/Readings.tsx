import { formatReading } from '../measurements/units';
import { useSimulationView } from '../../simulation/view';
import type { PartInstance } from '../../circuit/document';
import type { PortReading } from '../../parts/ports';
import { getPart } from '../../parts/registry';
import { getRheostatResistances, rheostat } from '../../parts/rheostat';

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

/** 单个电气端口的采样量、模型阻值和时间窗口统计。 */
function PortMeters({ reading, transient, resistance }: {
  /** 缺少采样时展示空值。 */ reading?: PortReading;
  /** 是否展示时域统计。 */ transient: boolean;
  /** 当前参数决定的支路阻值，不依赖求解结果。 */ resistance?: number;
}) {
  return <dl className="meter-grid">
    {resistance !== undefined && <Meter label="阻值" value={resistance} unit="Ω" />}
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

/** 仪器主读数与多端口明细消费同一帧，各支路不混用电压或电流。 */
export function Readings({ part, transient }: {
  /** 元件实例及当前参数。 */ part: PartInstance;
  /** 是否展示时间窗口统计。 */ transient: boolean;
}) {
  const definition = getPart(part.type);
  const reading = useSimulationView((s) => s.parts[part.id]);
  const presentation = definition.present?.(part.parameters, reading);
  const resistances: Record<string, number> | undefined = part.type === rheostat.type
    ? getRheostatResistances(part.parameters.resistance!, part.parameters.position!) : undefined;
  if (definition.groundPin !== undefined) return <dl className="meter-grid">
    <Meter label="参考电位" value={0} unit="V" note="电位基准" />
    <Meter label="流入地端" value={reading?.current} unit="A" />
  </dl>;
  return <>
    {presentation?.state && <p className="part-state">{presentation.state}</p>}
    {presentation?.measurement && <dl className="meter-grid instrument-reading"><Meter {...presentation.measurement} /></dl>}
    {definition.ports ? definition.ports.map((port) => <section className="port-readings" key={port.id}>
      <h4>{port.label}</h4><PortMeters reading={reading?.ports?.[port.id]} transient={transient} resistance={resistances?.[port.id]} />
    </section>) : <PortMeters reading={reading} transient={transient} />}
  </>;
}

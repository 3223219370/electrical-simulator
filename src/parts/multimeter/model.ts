import type { DcContext, DcModel, PinDefinition, PortModel } from '../definition';
import type { PartPort } from '../ports';
import { dialAt, dialKey, Jack, redJack, MeterFunction as F, type DialStop } from './dial';

export const meterPins: readonly PinDefinition[] = [
  { id: Jack.Amp, label: '20A', side: 'bottom', offset: 14 },
  { id: Jack.Milli, label: 'mA', side: 'bottom', offset: 38 },
  { id: Jack.Com, label: 'COM', side: 'bottom', offset: 62 },
  { id: Jack.Sense, label: 'VΩ', side: 'bottom', offset: 86 },
  { id: Jack.Emitter, label: 'E', side: 'top', offset: 65 },
  { id: Jack.Base, label: 'B', side: 'top', offset: 78 },
  { id: Jack.Collector, label: 'C', side: 'top', offset: 91 },
];
export const meterPorts: readonly PartPort[] = [
  { id: Jack.Sense, label: 'VΩ / COM', positive: Jack.Sense, negative: Jack.Com },
  { id: Jack.Milli, label: 'mA / COM', positive: Jack.Milli, negative: Jack.Com, currentLimit: .2 },
  { id: Jack.Amp, label: '20A / COM', positive: Jack.Amp, negative: Jack.Com, currentLimit: 20 },
  { id: Jack.Base, label: 'B / E', positive: Jack.Base, negative: Jack.Emitter, reference: true },
  { id: Jack.Collector, label: 'C / E', positive: Jack.Collector, negative: Jack.Emitter, reference: true },
];

const capTestResistance = 1000;
/** 调整测试频率，使满量程电容的容抗与串联测试电阻相当。 */
export function excitationFrequency(stop: DialStop): number | undefined {
  return stop.fn === F.Cap && stop.limit ? 1 / (2 * Math.PI * capTestResistance * stop.limit) : undefined;
}

/** 所有外部输入是实际支路；量程只切换激励和显示，不替用户移动导线。 */
export function buildMeter({ index, node, value }: DcContext, startTime?: number): DcModel {
  const stop = dialAt(value(dialKey));
  const lines: string[] = [];
  const ports: Record<string, PortModel> = {};
  /** 有限输入阻抗或分流器；未选中的测试座只有绝缘漏电。 */
  function resistor(pin: Jack, common: Jack, resistance: number) {
    lines.push(`rmm${index}_${pin} ${node(pin)} ${node(common)} ${resistance}`);
    ports[pin] = { resistance };
  }
  /** 串联电阻和内部源，读回流入测量端的实际电流。 */
  function drive(pin: Jack, common: Jack, resistance: number, excitation: string) {
    const inner = `mm${index}_${pin}`, source = `v${inner}`;
    lines.push(`${source} ${inner} ${node(common)} ${excitation}`, `r${inner} ${node(pin)} ${inner} ${resistance}`);
    ports[pin] = { currentVector: `i(${source})` };
  }
  resistor(Jack.Milli, Jack.Com, 1);
  resistor(Jack.Amp, Jack.Com, .01);
  if (stop.fn === F.Gain) {
    const sign = stop.polarity === 'PNP' ? -1 : 1;
    drive(Jack.Base, Jack.Emitter, 220000, `DC ${3 * sign}`);
    drive(Jack.Collector, Jack.Emitter, 100, `DC ${3 * sign}`);
  } else {
    resistor(Jack.Base, Jack.Emitter, 1e12);
    resistor(Jack.Collector, Jack.Emitter, 1e12);
  }
  if (stop.fn === F.Ohm || stop.fn === F.Continuity) {
    drive(Jack.Sense, Jack.Com, Math.max(100, (stop.limit ?? 1000) / 2), 'DC 1.5');
  } else if (stop.fn === F.Diode) {
    drive(Jack.Sense, Jack.Com, 2200, 'DC 3');
  } else if (stop.fn === F.Cap) {
    const hz = excitationFrequency(stop)!;
    const phase = ((startTime ?? 0) % (1 / hz)) * hz * 360;
    drive(Jack.Sense, Jack.Com, capTestResistance, startTime === undefined ? 'DC 0' : `DC 0 SIN(0 1 ${hz} 0 0 ${phase})`);
  } else {
    resistor(Jack.Sense, Jack.Com, [F.Vdc, F.Vac, F.Hz, F.Live].includes(stop.fn) ? 1e7 : 1e12);
  }
  const input = ports[redJack(stop)]!;
  if (stop.fn === F.Idc || stop.fn === F.Iac) input.meterAnalysis = 'current';
  if (stop.fn === F.Vdc || stop.fn === F.Vac) input.meterAnalysis = 'voltage';
  if (stop.fn === F.Hz) input.meterAnalysis = 'frequency';
  if (stop.fn === F.Cap) input.meterAnalysis = 'capacitance';
  return { lines, ports };
}

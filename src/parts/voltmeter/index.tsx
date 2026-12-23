import { z } from 'zod';
import { PartCategory } from '../categories';
import type { PartDefinition } from '../definition';
import { resistivePins } from '../resistive';

/** 电压表的并联接线符号。 */
function VoltmeterSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h33m30 0h33" /><circle cx="48" cy="16" r="15" />
    <path d="m41 9 7 15 7-15" /></svg>;
}

/** 有限输入阻抗让测量负载效应可观察，不改变外部电源的参考端。 */
export const voltmeter = {
  type: 'voltmeter', name: '电压表', category: PartCategory.Instrument, prefix: 'VM', instrument: 'voltmeter',
  pins: resistivePins, description: '并联在被测两端，A 为正端；有限输入电阻会产生微小负载电流。',
  parameters: [{ id: 'inputResistance', label: '输入电阻', unit: 'Ω', initial: 1e7, schema: z.number().min(1) }],
  Symbol: VoltmeterSymbol,
  /** 仪表电流计入导线守恒，不能把并联表误当成绝对开路。 */
  buildDc({ index, node, value }) {
    const resistance = value('inputResistance');
    return { lines: [`r${index} ${node('a')} ${node('b')} ${resistance}`], resistance };
  },
  /** 直流显示带符号电压，时域显示窗口有效值。 */
  present(_parameters, reading) {
    if (!reading) return { state: '并联测量' };
    return { measurement: { label: reading.voltageRms === undefined ? '电压' : '电压有效值',
      value: reading.voltageRms ?? reading.voltage, unit: 'V' } };
  },
} satisfies PartDefinition;

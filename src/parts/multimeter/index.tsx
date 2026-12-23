import { z } from 'zod';
import { PartCategory } from '../categories';
import type { PartDefinition } from '../definition';
import { resistivePins } from '../resistive';

/** 仪表档位只在一个枚举中定义，参数、模型和读数共同使用。 */
export enum MultimeterMode {
  /** 高输入阻抗电压档。 */ Voltage = 0,
  /** 低阻分流电流档。 */ Current = 1,
  /** 内置测试电源的电阻档。 */ Resistance = 2,
}

/** 多用电表面板与档位旋钮。 */
function MultimeterSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h30m36 0h30M30 2h36v28H30zM36 7h24v7H36z" />
    <circle cx="48" cy="23" r="4" /><path d="m48 23 3-3" /></svg>;
}

/** 同一对表笔随档位改变内部电路，不以显示公式伪装电阻测量。 */
export const multimeter = {
  type: 'multimeter', name: '多用电表', category: PartCategory.Instrument, prefix: 'MM', instrument: 'multimeter',
  pins: resistivePins, referencePin: 'b',
  description: 'V 档输入 10 MΩ；A 档内阻 0.1 Ω；Ω 档内置 1.5 V 电源和 1 kΩ 电阻，只测断电网络。时域 V/A 显示有效值。',
  parameters: [{ id: 'mode', label: '测量档位', unit: '', initial: MultimeterMode.Voltage,
    choices: [{ value: MultimeterMode.Voltage, label: '电压 V · 并联' }, { value: MultimeterMode.Current, label: '电流 A · 串联' },
      { value: MultimeterMode.Resistance, label: '电阻 Ω · 断电测量' }],
    schema: z.number().int().min(MultimeterMode.Voltage).max(MultimeterMode.Resistance) }],
  Symbol: MultimeterSymbol,
  /** 求解前按实际档位检查有源网络。 */
  resistanceMeasurement(parameters) { return parameters.mode === MultimeterMode.Resistance; },
  /** 电阻档由测试电源产生电流，R = U / 流出表笔的电流。 */
  buildDc({ index, node, value }) {
    const mode = value('mode');
    if (mode === MultimeterMode.Resistance) {
      const source = `v${index}`, inside = `mm${index}`;
      return { lines: [`${source} ${inside} ${node('b')} DC 1.5`, `r${index} ${node('a')} ${inside} 1000`], currentVector: `i(${source})` };
    }
    const resistance = mode === MultimeterMode.Current ? 0.1 : 1e7;
    return { lines: [`r${index} ${node('a')} ${node('b')} ${resistance}`], resistance };
  },
  /** 开路显示 OL；反向供能不输出看似可信的负电阻。 */
  present(parameters, reading) {
    if (!reading) return { state: '等待表笔接线' };
    if (parameters.mode === MultimeterMode.Resistance) {
      const resistance = reading.current < -1e-10 ? -reading.voltage / reading.current : Infinity;
      return { state: 'Ω 档 · 仅限断电网络', measurement: { label: '电阻', value: resistance >= 0 ? resistance : Infinity, unit: 'Ω' } };
    }
    const current = parameters.mode === MultimeterMode.Current;
    return { measurement: current ? { label: '电流', value: reading.currentRms ?? reading.current, unit: 'A' }
      : { label: '电压', value: reading.voltageRms ?? reading.voltage, unit: 'V' } };
  },
} satisfies PartDefinition;

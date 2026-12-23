import { z } from 'zod';
import { PartCategory } from '../categories';
import type { PartDefinition } from '../definition';

/** 双通道示波器，四个端子对应两对独立差分探针。 */
function OscilloscopeSymbol() {
  return <svg viewBox="0 0 96 48"><path d="M0 12h23m50 0h23M0 36h23m50 0h23M23 3h50v42H23z" />
    <path d="M29 18q5-14 10 0t10 0 10 0h8M29 31h7v-7h10v13h11v-6h10" /></svg>;
}

/** 两个差分通道分别有输入阻抗，未接入的通道自身定零不拖垮另一通道。 */
export const oscilloscope = {
  type: 'oscilloscope', name: '双通道示波器', category: PartCategory.Instrument, prefix: 'OSC', instrument: 'scope', symbolHeight: 40,
  description: 'CH1、CH2 各用一对差分表笔，默认输入电阻 1 MΩ；时域模式同时观察两路电压波形。',
  pins: [
    { id: 'a1', label: 'CH1 +', side: 'left', offset: 25 }, { id: 'b1', label: 'CH1 −', side: 'right', offset: 25 },
    { id: 'a2', label: 'CH2 +', side: 'left', offset: 75 }, { id: 'b2', label: 'CH2 −', side: 'right', offset: 75 },
  ],
  ports: [
    { id: 'ch1', label: 'CH1', positive: 'a1', negative: 'b1', reference: true },
    { id: 'ch2', label: 'CH2', positive: 'a2', negative: 'b2', reference: true },
  ],
  parameters: [{ id: 'inputResistance', label: '各通道输入电阻', unit: 'Ω', initial: 1e6, schema: z.number().min(1) }],
  Symbol: OscilloscopeSymbol,
  /** 每条输入支路都有自己的电流读数，不把两个负端短接。 */
  buildDc({ index, node, value }) {
    const resistance = value('inputResistance');
    return { lines: [`ra${index} ${node('a1')} ${node('b1')} ${resistance}`, `rb${index} ${node('a2')} ${node('b2')} ${resistance}`],
      ports: { ch1: { resistance }, ch2: { resistance } } };
  },
} satisfies PartDefinition;

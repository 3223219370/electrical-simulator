import { PartCategory } from '../categories';
import { z } from 'zod';
import type { DcContext, PartDefinition } from '../definition';

const positive = 'positive';
const negative = 'negative';
const voltage = 'voltage';

/** 带有极性标记的独立电压源符号。 */
function SourceSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h33m30 0h33" /><circle cx="48" cy="16" r="15" /><path d="M38 16h8m-4-4v8m6-4h8" /></svg>;
}

/** 独立直流源；电流正方向采用流入正极的被动符号约定。 */
export const dcSource = {
  type: 'dc-source', name: '直流电压源', category: PartCategory.Power, source: true,
  description: '保持设定的端电压。供电时电流流出正极，吸收功率为负。', prefix: 'V', referencePin: negative,
  pins: [{ id: positive, label: '+', side: 'left' }, { id: negative, label: '−', side: 'right' }],
  connection: { dc: 'ideal-voltage', transient: 'ideal-voltage' },
  parameters: [{ id: voltage, label: '输出电压', unit: 'V', initial: 12, schema: z.number() }],
  Symbol: SourceSymbol,
  /** 实例序号生成器件名，用户输入的文字不会进入网表。 */
  buildDc({ index, node, value }: DcContext) {
    const name = `v${index}`;
    return { lines: [`${name} ${node(positive)} ${node(negative)} DC ${value(voltage)}`], currentVector: `i(${name})` };
  },
} as const satisfies PartDefinition;

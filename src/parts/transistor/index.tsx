import { z } from 'zod';
import { PartCategory } from '../categories';
import type { PartDefinition } from '../definition';

/** 三端双极型晶体管，可作为 hFE 测试座的实际被测件。 */
function TransistorSymbol({ active }: { /** PNP 型的箭头朝向基极。 */ active?: boolean }) {
  return <svg viewBox="0 0 96 48"><path d="M0 24h40m0-14v28m0-14L67 8h29M40 24l27 16h29" />
    <path d={active ? 'm56 30-7-1 4 6' : 'm57 37 7 1-4-6'} /></svg>;
}
/** 管型与参数驱动原生 ngspice 模型，测试表通过实际 Ib 与 Ic 测得增益。 */
export const transistor = {
  type: 'bjt', name: '三极管 NPN / PNP', category: PartCategory.Sensor, prefix: 'Q',
  description: 'B 基极、C 集电极、E 发射极。测 hFE 时对应接入万用表测试座并选择同一管型。β 为正向放大区模型参数，实测增益取决于偏置。',
  pins: [{ id: 'b', label: 'B', side: 'left' }, { id: 'c', label: 'C', side: 'right', offset: 17 },
    { id: 'e', label: 'E', side: 'right', offset: 83 }],
  ports: [{ id: 'base', label: '基极', positive: 'b', negative: 'e' }, { id: 'collector', label: '集电极', positive: 'c', negative: 'e' }],
  symbolHeight: 44, Symbol: TransistorSymbol,
  parameters: [{ id: 'pnp', label: '管型', unit: '', initial: 0, choices: [{ value: 0, label: 'NPN' }, { value: 1, label: 'PNP' }],
    schema: z.number().int().min(0).max(1) }, { id: 'beta', label: '正向电流增益 β', unit: '', initial: 120, schema: z.number().positive().max(2000) }],
  /** 元件符号箭头跟随管型。 */
  present(parameters) { return { symbol: { active: Boolean(parameters.pnp) } }; },
  /** 串联零伏探针获取基极及集电极电流，发射极电流由 KCL 决定。 */
  buildDc({ index, node, value }) {
    const b = `qb${index}`, c = `qc${index}`, model = `bjt${index}`;
    return { lines: [`v${b} ${node('b')} ${b} 0`, `v${c} ${node('c')} ${c} 0`,
      `q${index} ${c} ${b} ${node('e')} ${model}`, `.model ${model} ${value('pnp') ? 'PNP' : 'NPN'}(IS=1e-14 BF=${value('beta')} BR=1)`],
      ports: { base: { currentVector: `i(v${b})` }, collector: { currentVector: `i(v${c})` } } };
  },
} satisfies PartDefinition;

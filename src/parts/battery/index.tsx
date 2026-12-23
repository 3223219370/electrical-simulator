import { z } from 'zod';
import { PartCategory } from '../categories';
import { dcSource } from '../dc-source';
import type { DcContext, PartDefinition } from '../definition';

/** 电池长线为正极，短线为负极。 */
function BatterySymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h41m0-13v26m9-21v16m0-8h46M30 5h6m-3-3v6" /></svg>;
}

/** 串联电池组沿用统一的极性约定。 */
function BatteryPackSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h31m0-13v26m8-21v16m0-8h17m0-13v26m8-21v16m0-8h32" /></svg>;
}

/** 电动势串联内阻；电流向量同时覆盖供电和反向充电。 */
function batteryModel({ index, node, value }: DcContext, count = 1) {
  const source = `v${index}`, inside = `battery${index}`;
  return { lines: [`${source} ${inside} ${node('negative')} DC ${value('voltage') * count}`,
    `r${index} ${node('positive')} ${inside} ${value('internalResistance') * count}`], currentVector: `i(${source})` };
}

/** 单节电池不模拟化学电量耗尽，端电压随负载和内阻变化。 */
export const battery = {
  type: 'battery', name: '电池', category: PartCategory.Power, prefix: 'BAT', source: true,
  pins: dcSource.pins, referencePin: dcSource.referencePin,
  description: '电动势串联内阻的单节电池；供电时路端电压降低，不模拟电量耗尽。',
  parameters: [
    { id: 'voltage', label: '电动势', unit: 'V', initial: 1.5, schema: z.number().positive() },
    { id: 'internalResistance', label: '内阻', unit: 'Ω', initial: 0.1, schema: z.number().min(0.001) },
  ] as const, Symbol: BatterySymbol,
  /** 单节电池等效电路。 */ buildDc(context: DcContext) { return batteryModel(context); },
} satisfies PartDefinition;

/** 串联同型号电池，电动势和内阻都随节数相加。 */
export const batteryPack = {
  ...battery, type: 'battery-pack', name: '电池组', prefix: 'BP', Symbol: BatteryPackSymbol,
  description: '相同电池串联；总电动势和总内阻均为单节值乘以节数。',
  parameters: [...battery.parameters,
    { id: 'count', label: '串联节数', unit: '节', initial: 4, schema: z.number().int().min(1).max(24) }],
  /** 节数作为同一物理模型的倍率。 */ buildDc(context: DcContext) { return batteryModel(context, context.value('count')); },
} satisfies PartDefinition;

/** 实验电源暴露电动势和内阻，便于测量 U = E − Ir。 */
export const realSource = {
  ...battery, type: 'real-source', name: '带内阻电源', prefix: 'VS', Symbol: dcSource.Symbol,
  description: '电动势与内阻可调；供电时 U = E − Ir，可用于伏安法测电源内阻。',
  parameters: [
    { ...battery.parameters[0], initial: 6 },
    { ...battery.parameters[1], initial: 1 },
  ],
} satisfies PartDefinition;

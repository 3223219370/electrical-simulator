import { PartCategory } from '../categories';
import { z } from 'zod';
import { dcSource } from '../dc-source';
import type { DcContext, PartDefinition, TransientContext } from '../definition';

/** 正弦交流电压源。 */
function SineSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h33m30 0h33" /><circle cx="48" cy="16" r="15" />
    <path d="M37 16q5-13 11 0t11 0" fill="none" /></svg>;
}

/** 独立源的电流遵循流入正极为正；瞬态块之间仅平移相位。 */
function sourceModel({ index, node }: DcContext, waveform: string) {
  const name = `v${index}`;
  return { lines: [`${name} ${node('positive')} ${node('negative')} DC 0 ${waveform}`], currentVector: `i(${name})` };
}

/** 零直流偏置；峰值与频率均使用基本单位。 */
export const acSource = {
  type: 'ac-source', name: '正弦电压源', category: PartCategory.Power, source: true, prefix: 'VAC', pins: dcSource.pins,
  referencePin: dcSource.referencePin, connection: dcSource.connection,
  description: '正弦波，电压参数为峰值。直流工作点取零偏置。',
  parameters: [
    { id: 'voltage', label: '峰值电压', unit: 'V', initial: 12, schema: z.number().nonnegative() },
    { id: 'frequency', label: '频率', unit: 'Hz', timeScale: 'frequency', initial: 50, schema: z.number().positive() },
  ], Symbol: SineSymbol,
  /** 直流分析只取零偏置。 */
  buildDc(context: DcContext) { return sourceModel(context, ''); },
  /** SIN 的相位以度表示，续算时保留绝对时间对应的相位。 */
  buildTransient(context: TransientContext) {
    const hz = context.value('frequency');
    const phase = ((context.startTime % (1 / hz)) * hz) * 360;
    return sourceModel(context, `SIN(0 ${context.value('voltage')} ${hz} 0 0 ${phase})`);
  },
} satisfies PartDefinition;

import { z } from 'zod';
import { PartCategory } from '../categories';
import type { PartDefinition, SymbolProps } from '../definition';
import { resistivePins } from '../resistive';

/** 中央零位指针可向两侧偏转，表示微弱电流的方向。 */
function GalvanometerSymbol({ position = 0.5 }: SymbolProps) {
  const angle = (position - 0.5) * Math.PI / 1.5;
  return <svg viewBox="0 0 96 32"><path d="M0 16h33m30 0h33" /><circle cx="48" cy="16" r="15" />
    <path d={`M48 24L${48 + 15 * Math.sin(angle)} ${24 - 15 * Math.cos(angle)}`} /><path d="M38 9v3m10-7v3m10 1v3" /></svg>;
}

/** 灵敏电流计保留线圈内阻，满偏量程只控制读数与指针，不改真实电流。 */
export const galvanometer = {
  type: 'galvanometer', name: '灵敏电流计', category: PartCategory.Instrument, prefix: 'G', instrument: 'galvanometer',
  pins: resistivePins, description: '中央零位电流计，正负偏转表示方向；超过满偏电流时提示超量程。',
  parameters: [
    { id: 'resistance', label: '线圈内阻', unit: 'Ω', initial: 100, schema: z.number().positive() },
    { id: 'range', label: '满偏电流', unit: 'A', initial: 0.001, schema: z.number().positive() },
  ], Symbol: GalvanometerSymbol,
  /** 线圈按电阻等效，串联电流直接测得。 */
  buildDc({ index, node, value }) {
    const resistance = value('resistance');
    return { lines: [`r${index} ${node('a')} ${node('b')} ${resistance}`], resistance };
  },
  /** 指针限幅不裁掉实际的超量程读数。 */
  present(parameters, reading) {
    const ratio = (reading?.current ?? 0) / parameters.range!;
    let state = '中央零位';
    if (Math.abs(ratio) > 1) state = '超量程';
    else if (ratio > 1e-6) state = '正向偏转';
    else if (ratio < -1e-6) state = '反向偏转';
    return { symbol: { position: (Math.max(-1, Math.min(1, ratio)) + 1) / 2 },
      state,
      measurement: reading ? { label: '电流', value: reading.current, unit: 'A' } : undefined };
  },
} satisfies PartDefinition;

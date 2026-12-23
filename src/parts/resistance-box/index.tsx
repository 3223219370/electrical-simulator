import { z } from 'zod';
import type { PartDefinition } from '../definition';
import { resistor } from '../resistor';

/** 电阻箱符号，阻值在属性栏按整数欧姆设置。 */
function ResistanceBoxSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h24m48 0h24M24 5h48v22H24z" />
    <circle cx="34" cy="16" r="3" /><circle cx="48" cy="16" r="3" /><circle cx="62" cy="16" r="3" /></svg>;
}

/** 数字电阻箱保留 10 mΩ 引线电阻，零档可用于短接演示。 */
export const resistanceBox = {
  ...resistor, type: 'resistance-box', name: '电阻箱', prefix: 'RB', Symbol: ResistanceBoxSymbol,
  description: '整数欧姆步进的电阻箱，范围 0～99999 Ω；另有 10 mΩ 引线电阻。',
  parameters: [{ id: 'resistance', label: '档位阻值', unit: 'Ω', timeScale: 'resistance', initial: 100,
    liveControl: true, schema: z.number().int().min(0).max(99999) }],
  /** 零档也有有限引线电阻，不生成零欧姆电阻。 */
  buildDc({ index, node, value }) {
    const resistance = value('resistance') + 0.01;
    return { lines: [`r${index} ${node('a')} ${node('b')} ${resistance}`], resistance };
  },
} satisfies PartDefinition;

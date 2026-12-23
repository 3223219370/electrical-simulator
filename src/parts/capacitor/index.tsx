import { PartCategory } from '../categories';
import { z } from 'zod';
import type { DcContext, PartDefinition, TransientContext } from '../definition';
import { resistivePins } from '../resistive';

/** 平行板电容，左极板为测量正端。 */
function CapacitorSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h44m8 0h44M44 3v26M52 3v26" /></svg>;
}

/** 零伏串联探针读取位移电流，避免用显示帧差分估算。 */
function capacitorModel({ index, node, value }: DcContext, initial: number) {
  const meter = `vp${index}`;
  return { lines: [`${meter} ${node('a')} x${index} 0`,
    `c${index} x${index} ${node('b')} ${value('capacitance')} IC=${initial}`], currentVector: `i(${meter})` };
}

/** 电容的记忆量为 A 相对 B 的电压。 */
export const capacitor = {
  type: 'capacitor', name: '电容', category: PartCategory.Passive, prefix: 'C', pins: resistivePins,
  description: '按端电压储能；直流稳态开路，瞬态从上次电压继续充放电。',
  connection: { dc: 'open' },
  parameters: [{ id: 'capacitance', label: '电容', unit: 'F', timeScale: 'capacitance', initial: 0.001, schema: z.number().positive() }],
  Symbol: CapacitorSymbol,
  /** 直流由 ngspice 的原生电容模型开路。 */
  buildDc(context: DcContext) { return capacitorModel(context, 0); },
  /** ngspice 用 IC 作为本段的起始极板电压。 */
  buildTransient(context: TransientContext) { return capacitorModel(context, context.previous?.voltage ?? 0); },
} satisfies PartDefinition;

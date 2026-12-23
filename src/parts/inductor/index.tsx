import { PartCategory } from '../categories';
import { z } from 'zod';
import type { DcContext, PartDefinition, TransientContext } from '../definition';
import { resistivePins } from '../resistive';

/** 电感线圈符号。 */
function InductorSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h24q0-13 6-13t6 13q0-13 6-13t6 13q0-13 6-13t6 13q0-13 6-13t6 13h24"
    fill="none" /></svg>;
}

/** 使用原生电感支路电流；UIC 下 IC 的方向同 A → B。 */
function inductorModel({ index, node, value }: DcContext, initial: number) {
  const name = `l${index}`;
  return { lines: [`${name} ${node('a')} ${node('b')} ${value('inductance')} IC=${initial}`], currentVector: `i(${name})` };
}

/** 直流稳态短路但仍保留可测电流。 */
export const inductor = {
  type: 'inductor', name: '电感', category: PartCategory.Passive, prefix: 'L', pins: resistivePins,
  description: '按支路电流储能；直流稳态等效短路，瞬态保持电流连续。',
  connection: { dc: 'ideal-voltage' },
  parameters: [{ id: 'inductance', label: '电感', unit: 'H', timeScale: 'inductance', initial: 0.1, schema: z.number().positive() }],
  Symbol: InductorSymbol,
  /** 工作点由 ngspice 求出电感的最终电流。 */
  buildDc(context: DcContext) { return inductorModel(context, 0); },
  /** 以最后一次实际读到的电感电流续算。 */
  buildTransient(context: TransientContext) { return inductorModel(context, context.previous?.current ?? 0); },
} satisfies PartDefinition;

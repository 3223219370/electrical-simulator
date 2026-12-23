import { z } from 'zod';
import type { DcContext, NumberParameter } from './definition';

/** 电磁执行器共用的绕组参数，时间尺度参与瞬态采样窗口估算。 */
export const coilParameters = [
  { id: 'resistance', label: '线圈电阻', unit: 'Ω', timeScale: 'resistance', initial: 100, schema: z.number().positive() },
  { id: 'inductance', label: '线圈电感', unit: 'H', timeScale: 'inductance', initial: 0.1, schema: z.number().positive() },
  { id: 'pickupCurrent', label: '动作电流', unit: 'A', initial: 0.03, schema: z.number().positive() },
] as const satisfies readonly NumberParameter[];

/** 绕组以串联 RL 建模，电感的原生电流同时用于续算和动作判断。 */
export function buildCoil({ index, node, value }: DcContext, initialCurrent = 0) {
  const inductor = `l${index}`, inside = `coil${index}`;
  return { lines: [`r${index} ${node('a')} ${inside} ${value('resistance')}`,
    `${inductor} ${inside} ${node('b')} ${value('inductance')} IC=${initialCurrent}`], currentVector: `i(${inductor})` };
}

import { z } from 'zod';
import type { DcContext, DcModel, NumberParameter, PinDefinition } from './definition';

export const resistivePins = [
  { id: 'a', label: 'A', side: 'left' },
  { id: 'b', label: 'B', side: 'right' },
] as const satisfies readonly PinDefinition[];

/** 线性负载共享同一个阻值定义，单位始终为欧姆。 */
export const resistance: NumberParameter = {
  id: 'resistance', label: '电阻', unit: 'Ω', timeScale: 'resistance', initial: 20,
  schema: z.number().positive('阻值必须大于零'),
};

/** 电阻及简化灯泡均映射为一个 ngspice 电阻。 */
export function buildResistiveDc({ index, node, value }: DcContext): DcModel {
  const ohms = value(resistance.id);
  return { lines: [`r${index} ${node(resistivePins[0].id)} ${node(resistivePins[1].id)} ${ohms}`], resistance: ohms };
}

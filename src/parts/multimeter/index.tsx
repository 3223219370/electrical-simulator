import { z } from 'zod';
import { PartCategory } from '../categories';
import type { PartDefinition } from '../definition';
import { dialAt, dialKey, dialStops, Jack, MeterFunction as F, rangeFor, usesTestSource } from './dial';
import { buildMeter, excitationFrequency, meterPins, meterPorts } from './model';
import { MultimeterSymbol } from './Symbol';
export { MultimeterMode } from './dial';

/** 数字多用电表：旋钮、接线、量程和网表共享同一套档位定义。 */
export const multimeter = {
  type: 'multimeter', name: '多用电表（万用表）', category: PartCategory.Instrument, prefix: 'MM', instrument: 'multimeter',
  pins: meterPins, ports: meterPorts, referencePin: Jack.Com, size: { width: 216, height: 348 },
  description: '黑表笔接 COM，红表笔按档位换孔。电压并联、电流串联；电阻、通断、二极管、电容和 hFE 只测断电器件。电流孔始终接有分流器，超过额定电流将触发仪表保护。',
  parameters: [{ id: dialKey, label: '旋钮档位与量程', unit: '', initial: rangeFor(F.Vdc, 20).id,
    choices: dialStops.map(({ id, fn, label }) => ({ value: id, label: label === fn ? label : fn + ' · ' + label })),
    schema: z.number().int().refine((id) => dialStops.some((stop) => stop.id === id), '量程无效') }] as const,
  Symbol: MultimeterSymbol, damageLabel: '电流输入保护已断开',
  /** 只把实际施加激励的端口视为测试源；三极管座与表笔相互隔离。 */
  resistanceMeasurement(parameters, portId) {
    const { fn } = dialAt(parameters[dialKey]);
    if (fn === F.Gain) return portId === Jack.Base || portId === Jack.Collector;
    return portId === Jack.Sense && usesTestSource(fn);
  },
  /** 电容档的内部测试振荡器也参与瞬态采样时间窗选择。 */
  testFrequency(parameters) { return excitationFrequency(dialAt(parameters[dialKey])); },
  buildDc: buildMeter,
  /** 续算时测试正弦保持绝对相位。 */
  buildTransient(context) { return buildMeter(context, context.startTime); },
} satisfies PartDefinition;

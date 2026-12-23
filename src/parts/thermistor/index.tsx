import { z } from 'zod';
import { PartCategory } from '../categories';
import type { PartDefinition } from '../definition';
import { resistivePins } from '../resistive';

/** NTC 电阻的斜线与温度标记。 */
function ThermistorSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h27m42 0h27M27 8h42v16H27zM31 29h9L63 3" /></svg>;
}

/** B 参数模型以绝对温度计算，温度是外部实验控制量。 */
export const thermistor = {
  type: 'thermistor', name: '热敏电阻', category: PartCategory.Sensor, prefix: 'RT', pins: resistivePins,
  description: 'NTC 热敏电阻：温度升高，阻值下降。采用 B 参数公式，不模拟器件自热。',
  parameters: [
    { id: 'resistance', label: '25°C 阻值', unit: 'Ω', timeScale: 'resistance', initial: 1000, schema: z.number().positive() },
    { id: 'beta', label: 'B 常数', unit: 'K', initial: 3950, schema: z.number().min(1000).max(6000) },
    { id: 'temperature', label: '环境温度', unit: '°C', initial: 25, liveControl: true,
      slider: { min: -40, max: 125, step: 1 }, schema: z.number().min(-40).max(125) },
  ], Symbol: ThermistorSymbol,
  /** 摄氏温度只在模型边界转换为开尔文。 */
  buildDc({ index, node, value }) {
    const resistance = value('resistance') * Math.exp(value('beta') * (1 / (value('temperature') + 273.15) - 1 / 298.15));
    return { lines: [`r${index} ${node('a')} ${node('b')} ${resistance}`], resistance };
  },
  /** 环境温度与实际支路读数同时展示。 */
  present(parameters) { return { state: `环境 ${parameters.temperature} °C` }; },
} satisfies PartDefinition;

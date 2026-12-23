import { z } from 'zod';
import { PartCategory } from '../categories';
import type { PartDefinition } from '../definition';
import { resistivePins } from '../resistive';

/** 两个入射箭头表示光照作用。 */
function PhotoresistorSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 20h27m42 0h27M27 14h42v13H27zM39 1l8 9m-5-1 5 1-1-5M52 1l8 9m-5-1 5 1-1-5" /></svg>;
}

/** 光敏电阻采用幂律近似；零光照使用 0.01 lx 暗态上限。 */
export const photoresistor = {
  type: 'photoresistor', name: '光敏电阻', category: PartCategory.Sensor, prefix: 'RL', pins: resistivePins,
  description: '光照越强，阻值越小；R = R₁₀ × (10 / 照度)^0.7，暗态按 0.01 lx 计算。',
  parameters: [
    { id: 'resistance', label: '10 lx 阻值', unit: 'Ω', timeScale: 'resistance', initial: 10000, schema: z.number().positive() },
    { id: 'illuminance', label: '环境照度', unit: 'lx', initial: 100, liveControl: true, schema: z.number().min(0).max(100000) },
  ], Symbol: PhotoresistorSymbol,
  /** 暗态截止照度避免零照度除零，并保持有限的暗电阻。 */
  buildDc({ index, node, value }) {
    const resistance = value('resistance') * (10 / Math.max(0.01, value('illuminance'))) ** 0.7;
    return { lines: [`r${index} ${node('a')} ${node('b')} ${resistance}`], resistance };
  },
  /** 环境量变化与仿真状态分开显示。 */
  present(parameters) { return { state: `照度 ${parameters.illuminance} lx` }; },
} satisfies PartDefinition;

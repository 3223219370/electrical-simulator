import { PartCategory } from '../categories';
import { z } from 'zod';
import type { DcContext, NumberParameter, PartDefinition, SymbolProps } from '../definition';
import { buildResistiveDc, resistance, resistivePins } from '../resistive';

/** 灯丝的额定端电压；亮度模型和过载判断共用同一参数。 */
export const lampRatedVoltage = {
  id: 'ratedVoltage', label: '额定电压', unit: 'V', initial: 6,
  rating: 'voltage', schema: z.number().positive(),
} satisfies NumberParameter;

/** 灯泡的填色、灯丝和光晕均随耗散功率引起的热响应连续变化。 */
function LampSymbol({ brightness = 0 }: SymbolProps) {
  const glow = Math.min(1, Math.max(0, brightness));
  return <svg viewBox="0 0 96 32" style={{ overflow: 'visible' }}>
    <path d="M0 16h34m28 0h34" />
    <circle cx="48" cy="16" r="14" style={{ fill: `rgba(255, 192, 58, ${glow})`,
      filter: `drop-shadow(0 0 ${6 * glow}px rgba(255, 161, 38, ${glow}))`, transition: 'fill 160ms ease-out, filter 160ms ease-out' }} />
    <path d="m38 6 20 20m0-20L38 26" style={{ stroke: glow ? `rgb(${75 + 176 * glow}, ${64 + 163 * glow}, 88)` : undefined,
      transition: 'stroke 160ms ease-out' }} />
  </svg>;
}

/** 固定工作电阻；额定耗散功率由 U²/R 得到，不重复保存额定功率。 */
export const lamp = {
  type: 'lamp', name: '灯泡', category: PartCategory.Passive, prefix: 'LP', pins: resistivePins,
  description: '灯丝按固定电阻建模；耗散功率决定亮度，瞬态发光与冷却有热惯性。',
  parameters: [{ ...resistance, initial: 10 }, lampRatedVoltage],
  Symbol: LampSymbol,
  /** 额定功率与当前阻值配套，电压、电流和功率都沿用同一个电阻模型。 */
  buildDc(context: DcContext) {
    const model = buildResistiveDc(context);
    const ratedPower = context.value(lampRatedVoltage.id) ** 2 / context.value(resistance.id);
    return { ...model, thermalGlow: { ratedPower, timeConstant: 0.08 } };
  },
} satisfies PartDefinition;

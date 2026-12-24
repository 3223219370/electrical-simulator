import { PartCategory } from '../categories';
import { z } from 'zod';
import type { DcContext, NumberParameter, PartDefinition, SymbolProps } from '../definition';
import { buildResistiveDc, resistance, resistivePins } from '../resistive';

/** 灯丝的额定端电压；亮度模型和过载判断共用同一参数。 */
export const lampRatedVoltage = {
  id: 'ratedVoltage', label: '额定电压', unit: 'V', initial: 6,
  rating: 'voltage', schema: z.number().positive(),
} satisfies NumberParameter;

/** 亮度连续变化时，填色、光芒和灯丝在相邻采样之间平滑过渡。 */
const glowEase = '160ms ease-out';

/** 六道光芒等角排布并避开左右水平引线，半径覆盖灯体与光晕之间的空隙。 */
const lampRays = [30, 90, 150, 210, 270, 330].map((degrees) => {
  const radians = degrees * Math.PI / 180;
  const ray = (radius: number) => ({
    x: 48 + radius * Math.cos(radians), y: 16 + radius * Math.sin(radians),
  });
  return { degrees, start: ray(15.2), end: ray(18.6) };
});

/** 灯泡符号：未亮时保留交叉灯丝与玻璃高光，亮起时隐藏灯丝并以平面光晕和向外伸展的光芒表现发光。 */
function LampSymbol({ brightness = 0 }: SymbolProps) {
  const glow = Math.min(1, Math.max(0, brightness));
  // 玻璃高光随亮度从冷灰过渡到暖白；交叉灯丝在开始发光后淡出，避免亮灯图标中间残留 X。
  const sheenStroke = `rgb(${190 + 65 * glow}, ${205 + 46 * glow}, ${205 + 27 * glow})`;
  return <svg viewBox="0 0 96 32" style={{ overflow: 'visible' }}>
    <circle cx="48" cy="16" r="19" style={{ fill: `rgba(255, 196, 66, ${0.14 * glow})`, stroke: 'none', transition: `fill ${glowEase}` }} />
    <path d="M0 16h35.5m25 0h35.5" />
    <circle cx="48" cy="16" r="12.5" style={{ fill: `rgba(255, 209, 92, ${glow})`, transition: `fill ${glowEase}` }} />
    <g style={{ opacity: glow, transform: `scale(${0.9 + 0.1 * glow})`, transformOrigin: '48px 16px', stroke: '#f5a623', strokeWidth: 1.75,
      transition: `opacity ${glowEase}, transform ${glowEase}` }}>
      {lampRays.map(({ degrees, start, end }) => <line key={degrees} x1={start.x} y1={start.y} x2={end.x} y2={end.y} />)}
    </g>
    <path d="m39.2 7.2 17.6 17.6m0-17.6L39.2 24.8" style={{ opacity: glow > 0.01 ? 0 : 1, transition: `opacity ${glowEase}` }} />
    <path d="M39.5 12.1A9.4 9.4 0 0 1 44 7.5" style={{ stroke: sheenStroke, strokeWidth: 1.3, transition: `stroke ${glowEase}` }} />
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

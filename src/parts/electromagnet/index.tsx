import { PartCategory } from '../categories';
import { buildCoil, coilParameters } from '../coil';
import type { PartDefinition, SymbolProps } from '../definition';
import { resistivePins } from '../resistive';

/** 衔铁的位置仅由线圈电流达到动作阈值与否决定。 */
function ElectromagnetSymbol({ active = false }: SymbolProps) {
  return <svg viewBox="0 0 96 32"><path d="M0 21h25m46 0h25M25 21q0-15 6-15t6 15q0-15 6-15t6 15q0-15 6-15t6 15q0-15 5-15t5 15M25 25h46" />
    <path d={`M32 ${active ? 4 : 1}h32`} style={{ strokeWidth: 2 }} /></svg>;
}

/** 电磁铁教学模型包含绕组 RL 与吸合电流阈值，不计算空间磁场。 */
export const electromagnet = {
  type: 'electromagnet', name: '电磁铁', category: PartCategory.Electromagnetic, prefix: 'EM', pins: resistivePins,
  description: '线圈以 RL 建模；电流绝对值达到动作电流时衔铁吸合，低于阈值时释放。',
  parameters: coilParameters, Symbol: ElectromagnetSymbol, buildDc: buildCoil,
  /** 切换供电后保持线圈电流连续。 */
  buildTransient(context) { return buildCoil(context, context.previous?.current ?? 0); },
  /** 动作反馈只取实际电流，不按额定电压猜测。 */
  present(parameters, reading) {
    const active = !!reading && Math.abs(reading.current) >= parameters.pickupCurrent!;
    return { symbol: { active }, state: active ? '衔铁吸合' : '衔铁释放' };
  },
} satisfies PartDefinition;

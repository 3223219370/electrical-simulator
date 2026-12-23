import { PartCategory } from '../categories';
import { buildCoil, coilParameters } from '../coil';
import type { PartDefinition, SymbolProps } from '../definition';
import { resistivePins } from '../resistive';

/** 振铃动作作为线圈达到阈值的视觉反馈，页面不自动播放声音。 */
function BellSymbol({ active = false, running = false }: SymbolProps) {
  return <svg viewBox="0 0 96 32"><path d="M0 16h31m34 0h31M34 24h28M48 3v3" />
    <g className={active ? 'bell-moving' : undefined} style={{ transformOrigin: '48px 6px', animationPlayState: running ? 'running' : 'paused' }}>
      <path d="M34 24c4-4 1-18 14-18s10 14 14 18M44 27q4 5 8 0" />
    </g></svg>;
}

/** 电铃采用 RL 线圈加动作阈值，机械触点的高频自激过程不参与求解。 */
export const bell = {
  type: 'bell', name: '电铃', category: PartCategory.Electromagnetic, prefix: 'BZ', pins: resistivePins,
  description: '线圈以 RL 等效；达到动作电流时显示振铃。机械触点振荡与声波不在该教学模型内。',
  parameters: coilParameters, Symbol: BellSymbol, buildDc: buildCoil,
  /** 断电后继续消耗线圈储能。 */
  buildTransient(context) { return buildCoil(context, context.previous?.current ?? 0); },
  /** 振铃标记与图形动作共用同一个电流阈值。 */
  present(parameters, reading) {
    const active = !!reading && Math.abs(reading.current) >= parameters.pickupCurrent!;
    return { symbol: { active }, state: active ? '振铃' : '静止' };
  },
} satisfies PartDefinition;

import { PartCategory } from '../categories';
import { buildCoil, coilParameters } from '../coil';
import type { DcContext, PartDefinition, SymbolProps } from '../definition';

/** 线圈与常开触点在视觉和接线端上保持隔离。 */
function RelaySymbol({ active = false }: SymbolProps) {
  return <svg viewBox="0 0 96 48"><path d="M0 12h24m48 0h24M24 5h48v14H24zM0 36h30m36 0h30" />
    <path d={active ? 'M30 36h36' : 'M30 36 64 25'} /><path d="M48 19v10" strokeDasharray="2 3" /></svg>;
}

/** SPICE 开关由线圈电流控制，触点支路真的参与电路求解。 */
function relayModel(context: DcContext, current = 0) {
  const { index, node, value } = context;
  const coil = buildCoil(context, current), meter = `vp${index}`;
  return { lines: [...coil.lines, `bctrl${index} ctrl${index} 0 V=abs(i(l${index}))`,
    `${meter} ${node('c')} contact${index} 0`, `s${index} contact${index} ${node('d')} ctrl${index} 0 relay${index}`,
    `.model relay${index} SW(RON=0.001 ROFF=1e9 VT=${value('pickupCurrent')} VH=0)`],
  ports: { coil: { currentVector: coil.currentVector }, contact: { currentVector: `i(${meter})` } } };
}

/** 常开继电器无机械延时与滞回，适合演示弱电控制另一条回路。 */
export const relay = {
  type: 'relay', name: '继电器', category: PartCategory.Control, prefix: 'K', symbolHeight: 40,
  description: 'A/B 为控制线圈，C/D 为隔离的常开触点；达到动作电流时闭合，无机械延时和滞回。',
  pins: [
    { id: 'a', label: 'A · 线圈 +', side: 'left', offset: 25 }, { id: 'b', label: 'B · 线圈 −', side: 'right', offset: 25 },
    { id: 'c', label: 'C · 常开触点', side: 'left', offset: 75 }, { id: 'd', label: 'D · 常开触点', side: 'right', offset: 75 },
  ],
  ports: [{ id: 'coil', label: '控制线圈 A/B', positive: 'a', negative: 'b' },
    { id: 'contact', label: '常开触点 C/D', positive: 'c', negative: 'd', reference: true }],
  parameters: coilParameters, Symbol: RelaySymbol, buildDc: relayModel,
  /** 线圈储能沿自己的端口方向接续。 */
  buildTransient(context) { return relayModel(context, context.previous?.ports?.coil?.current ?? 0); },
  /** 主端口就是线圈，图形状态与 SPICE 开关采用同一动作阈值。 */
  present(parameters, reading) {
    const active = !!reading && Math.abs(reading.current) > parameters.pickupCurrent!;
    return { symbol: { active }, state: active ? '触点闭合' : '触点断开' };
  },
} satisfies PartDefinition;

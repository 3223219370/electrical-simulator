import { PartCategory } from '../categories';
import { z } from 'zod';
import type { DcContext, PartDefinition, SymbolProps } from '../definition';
import { resistivePins } from '../resistive';

/** 绕左接点转动的触刀，动画不影响仿真切换时刻。 */
function SwitchSymbol({ closed = false }: SymbolProps) {
  return <svg viewBox="0 0 96 32"><path d="M0 16h32m32 0h32" />
    <path d="M32 16h32" style={{ transformOrigin: '32px 16px', transform: `rotate(${closed ? 0 : -25}deg)`,
      transition: 'transform 140ms ease-out' }} />
    <circle cx="32" cy="16" r="2" /><circle cx="64" cy="16" r="2" /></svg>;
}

/** 有限触点电阻避免短接储能器件时产生数学冲激，断态漏电也计入电流。 */
export const manualSwitch = {
  type: 'switch', name: '开关', category: PartCategory.Control, prefix: 'S', pins: resistivePins,
  description: '闭合电阻 1 mΩ，断开电阻 1 GΩ。断开时保留有限漏电。',
  parameters: [{ id: 'closed', label: '闭合状态', unit: '', initial: 0, toggleLabels: ['断开', '闭合'], liveControl: true,
    schema: z.number().int().min(0).max(1) }],
  Symbol: SwitchSymbol,
  /** 同一接线拓扑下切换触点电阻，电容和电感可使用原储能量续算。 */
  buildDc({ index, node, value }: DcContext) {
    const resistance = value('closed') === 1 ? 1e-3 : 1e9;
    return { lines: [`r${index} ${node('a')} ${node('b')} ${resistance}`], resistance };
  },
} satisfies PartDefinition;

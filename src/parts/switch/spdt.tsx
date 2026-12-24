import { z } from 'zod';
import { PartCategory } from '../categories';
import type { DcContext, PartDefinition, SymbolProps } from '../definition';

/** 两档触点名称供参数操作、端口读数和状态提示共用。 */
const contactLabels = ['A → B', 'A → C'] as const;

/** A 为公共端，触刀始终接通 B/C 中的一端，与当前档位同步。 */
function SpdtSwitchSymbol({ closed = false }: SymbolProps) {
  return <svg viewBox="0 0 96 48">
    <path d="M0 24h32M64 12h32M64 36h32" />
    <path d={closed ? 'M32 24 64 36' : 'M32 24 64 12'} />
    <circle cx="32" cy="24" r="2" />
    <circle cx="64" cy="12" r="2" /><circle cx="64" cy="36" r="2" />
  </svg>;
}

/** 单刀双掷开关只有两个接通档位，两条支路各自参与求解和电流读取。 */
export const spdtSwitch = {
  type: 'spdt-switch', name: '单刀双掷开关', category: PartCategory.Control, prefix: 'S', symbolHeight: 40,
  description: 'A 为公共端，在 A→B 与 A→C 之间切换。接通电阻 1 mΩ，断开电阻 1 GΩ，断开支路保留有限漏电。',
  pins: [
    { id: 'a', label: 'A · 公共端', side: 'left' },
    { id: 'b', label: 'B · 上触点', side: 'right', offset: 25 },
    { id: 'c', label: 'C · 下触点', side: 'right', offset: 75 },
  ],
  ports: [
    { id: 'ab', label: contactLabels[0], positive: 'a', negative: 'b' },
    { id: 'ac', label: contactLabels[1], positive: 'a', negative: 'c' },
  ],
  parameters: [{ id: 'position', label: '接通触点', unit: '', initial: 0, toggleLabels: contactLabels, liveControl: true,
    schema: z.number().int().min(0).max(1) }],
  Symbol: SpdtSwitchSymbol,
  /** 状态只从已提交的档位派生，运行前后均显示当前接通支路。 */
  present(parameters) {
    return { state: contactLabels[parameters.position === 1 ? 1 : 0] };
  },
  /** 切换两条支路的触点电阻，沿用现有带电操作的储能续算机制。 */
  buildDc({ index, node, value }: DcContext) {
    const selectedC = value('position') === 1;
    const resistanceB = selectedC ? 1e9 : 1e-3;
    const resistanceC = selectedC ? 1e-3 : 1e9;
    return {
      lines: [`rb${index} ${node('a')} ${node('b')} ${resistanceB}`,
        `rc${index} ${node('a')} ${node('c')} ${resistanceC}`],
      ports: { ab: { resistance: resistanceB }, ac: { resistance: resistanceC } },
    };
  },
} satisfies PartDefinition;

import { PartCategory } from '../categories';
import type { PartDefinition } from '../definition';
import { buildResistiveDc, resistance, resistivePins } from '../resistive';

/** IEC 电阻符号，端子与节点左右两侧对齐。 */
function ResistorSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h29m38 0h29" /><rect x="29" y="9" width="38" height="14" rx="2" /></svg>;
}

/** 线性电阻元件。 */
export const resistor = {
  type: 'resistor', name: '电阻', category: PartCategory.Passive, description: '线性电阻，电流正方向为 A → B。',
  prefix: 'R', pins: resistivePins,
  parameters: [resistance], Symbol: ResistorSymbol, buildDc: buildResistiveDc,
} satisfies PartDefinition;

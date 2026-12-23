import { PartCategory } from '../categories';
import type { DcContext, PartDefinition } from '../definition';
import { resistivePins } from '../resistive';

/** 用矢量字形保持各平台的仪表标记一致。 */
function AmmeterSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h33m30 0h33" /><circle cx="48" cy="16" r="15" />
    <path d="m41 23 7-15 7 15m-11-5h8" fill="none" /></svg>;
}

/** 串接的理想零压降电流表。 */
export const ammeter = {
  type: 'ammeter', name: '电流表', category: PartCategory.Instrument, instrument: 'ammeter', prefix: 'AM', pins: resistivePins,
  description: '理想串联电流表，A → B 为正，无额外压降。', parameters: [], Symbol: AmmeterSymbol,
  connection: { dc: 'ideal-voltage', transient: 'ideal-voltage' },
  /** 零伏独立源的 MNA 支路未知量就是带符号的表读数。 */
  buildDc({ index, node }: DcContext) {
    const name = `v${index}`;
    return { lines: [`${name} ${node('a')} ${node('b')} 0`], currentVector: `i(${name})` };
  },
  /** 主读数为直流带符号电流，时域采用已求得的窗口有效值。 */
  present(_parameters, reading) {
    if (!reading) return { state: '串联测量' };
    return { measurement: { label: reading.currentRms === undefined ? '电流' : '电流有效值',
      value: reading.currentRms ?? reading.current, unit: 'A' } };
  },
} satisfies PartDefinition;

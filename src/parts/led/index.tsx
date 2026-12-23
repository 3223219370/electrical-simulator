import { z } from 'zod';
import { PartCategory } from '../categories';
import type { PartDefinition, SymbolProps } from '../definition';
import { diode } from '../diode';

/** LED 的两条向外箭头与电流驱动发光。 */
function LedSymbol({ brightness = 0 }: SymbolProps) {
  return <svg viewBox="0 0 96 32"><path d="M0 19h34m25 0h37M59 8v22M34 8l25 11-25 11z"
    style={{ fill: `rgba(238, 77, 54, ${brightness})` }} />
    <path d="m62 9 7-7m-5 0h5v5m3 8 7-7m-5 0h5v5" /></svg>;
}

/** 红色 LED 的非线性结模型；实际支路电流决定亮度和过流损坏。 */
export const led = {
  type: 'led', name: 'LED 发光二极管', category: PartCategory.Sensor, prefix: 'LED', pins: diode.pins,
  description: '红色 LED，正向电压约 2 V，需串联限流电阻；按电流发光，反向击穿约 5 V。',
  parameters: [{ id: 'ratedCurrent', label: '额定电流', unit: 'A', rating: 'current', initial: 0.02, schema: z.number().positive() }],
  Symbol: LedSymbol,
  /** 结电流由串联零伏探针取得，反向击穿也会进入过流判断。 */
  buildDc({ index, node }) {
    const meter = `vp${index}`;
    return { lines: [`${meter} ${node('anode')} led${index} 0`, `d${index} led${index} ${node('cathode')} ledmodel${index}`,
      `.model ledmodel${index} D(IS=1e-20 N=1.8 RS=10 BV=5 IBV=0.001)`], currentVector: `i(${meter})` };
  },
  /** 反向电流不发光；亮度始终由已求出的正向电流驱动。 */
  present(parameters, reading) {
    const brightness = reading ? Math.min(1, Math.max(0, reading.current) / parameters.ratedCurrent!) : 0;
    return { symbol: { brightness }, state: reading && brightness > 0.01 ? '发光' : '未发光' };
  },
} satisfies PartDefinition;

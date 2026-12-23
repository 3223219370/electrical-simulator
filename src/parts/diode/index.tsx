import { PartCategory } from '../categories';
import type { DcContext, PartDefinition } from '../definition';

/** 从阳极到带阻挡线的阴极。 */
function DiodeSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h35m24 0h37M59 3v26" />
    <path d="M35 3l24 13-24 13z" /></svg>;
}

/** 无结电容的硅二极管；静态指数特性由 ngspice 迭代，串联探针测量实际电流。 */
export const diode = {
  type: 'diode', name: '二极管', category: PartCategory.Sensor, prefix: 'D',
  description: '硅二极管，电流以阳极流向阴极为正；按非线性伏安特性求解。',
  pins: [{ id: 'anode', label: 'A', side: 'left' }, { id: 'cathode', label: 'K', side: 'right' }],
  parameters: [], Symbol: DiodeSymbol,
  /** 模型名、内部节点与测流源名均来自受信任的实例序号。 */
  buildDc({ index, node }: DcContext) {
    const meter = `vp${index}`;
    return { lines: [`${meter} ${node('anode')} x${index} 0`, `d${index} x${index} ${node('cathode')} silicon${index}`,
      `.model silicon${index} D(IS=1e-14 N=1 RS=0.1)`], currentVector: `i(${meter})` };
  },
} satisfies PartDefinition;

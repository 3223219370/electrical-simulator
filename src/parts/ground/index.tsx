import { PartCategory } from '../categories';
import type { PartDefinition } from '../definition';

/** 地线从符号上端连接到公共零电位。 */
function GroundSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M48 0v12m-16 0h32m-26 7h20m-14 7h8" /></svg>;
}

/** 所有显式地端都是一个公共节点；不引入人为的泄放电阻。 */
export const ground = {
  type: 'ground', name: '参考地', category: PartCategory.Reference, prefix: 'GND', pins: [{ id: 'g', label: 'G', side: 'top' }],
  description: '所有地端共用 0 V；没有显式地时，以第一个电压源的负端为参考。',
  groundPin: 'g', parameters: [], Symbol: GroundSymbol,
  /** 地端已由网络解析器并入 SPICE 节点 0，不单独盖章。 */
  buildDc() { return { lines: [] }; },
} satisfies PartDefinition;

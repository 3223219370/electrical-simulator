import { z } from 'zod';
import { PartCategory } from '../categories';
import type { PartDefinition } from '../definition';
import { resistivePins } from '../resistive';

/** 保险丝的封装与内部熔丝。 */
function FuseSymbol() {
  return <svg viewBox="0 0 96 32"><path d="M0 16h96M30 8h36v16H30z" /></svg>;
}

/** 教学阈值熔断复用统一的过载、断路和更换入口，不模拟 I²t 延时。 */
export const fuse = {
  type: 'fuse', name: '保险丝', category: PartCategory.Control, prefix: 'FU', pins: resistivePins,
  description: '熔丝电阻 0.1 Ω；直流电流或完整时域窗口的有效值超过额定电流后熔断，不模拟热延时。',
  damageLabel: '已熔断',
  parameters: [{ id: 'ratedCurrent', label: '额定电流', unit: 'A', rating: 'current', initial: 0.5, schema: z.number().positive() }],
  Symbol: FuseSymbol,
  /** 有限熔丝电阻使短路电流可测量并交给统一额定规则。 */
  buildDc({ index, node }) { return { lines: [`r${index} ${node('a')} ${node('b')} 0.1`], resistance: 0.1 }; },
} satisfies PartDefinition;

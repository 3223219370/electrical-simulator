import { z } from 'zod';
import { PartCategory } from '../categories';
import type { DcContext, PartDefinition, PortModel } from '../definition';
import type { PortReading } from '../ports';

/** 一、二次绕组间的铁芯不形成电气连接。 */
function TransformerSymbol() {
  return <svg viewBox="0 0 96 48"><path d="M0 12h24v2q14 0 14 5t-14 5q14 0 14 5t-14 5v2H0M96 12H72v2q-14 0-14 5t14 5q-14 0-14 5t14 5v2h24M45 8v32m6-32v32" /></svg>;
}

/** 两个有绕组电阻的电感由 K 耦合，匝数比通过电感平方比体现。 */
function transformerModel({ index, node, value }: DcContext, previous: Record<string, PortReading> = {}) {
  const ratio = value('secondaryTurns') / value('primaryTurns');
  const inductance = value('inductance');
  const lines: string[] = [], ports: Record<string, PortModel> = {};
  const windings = [
    { id: 'primary', a: 'p1', b: 'p2', inductance },
    { id: 'secondary', a: 's1', b: 's2', inductance: inductance * ratio ** 2 },
  ];
  for (const winding of windings) {
    const inductor = `l${index}${winding.id}`, inside = `w${index}${winding.id}`;
    lines.push(`r${index}${winding.id} ${node(winding.a)} ${inside} ${value('windingResistance')}`,
      `${inductor} ${inside} ${node(winding.b)} ${winding.inductance} IC=${previous[winding.id]?.current ?? 0}`);
    ports[winding.id] = { currentVector: `i(${inductor})` };
  }
  lines.push(`k${index} l${index}primary l${index}secondary ${value('coupling')}`);
  return { lines, ports };
}

/** 有限励磁电感与漏磁的变压器近似；直流稳态不会持续向次级传能。 */
export const transformer = {
  type: 'transformer', name: '变压器', category: PartCategory.Electromagnetic, prefix: 'T', symbolHeight: 40,
  description: 'P1/P2 为初级，S1/S2 为隔离次级，P1/S1 为同名端。采用磁耦合电感及绕组电阻，不模拟磁饱和。',
  pins: [
    { id: 'p1', label: 'P1 · 初级同名端', side: 'left', offset: 25 }, { id: 'p2', label: 'P2 · 初级', side: 'left', offset: 75 },
    { id: 's1', label: 'S1 · 次级同名端', side: 'right', offset: 25 }, { id: 's2', label: 'S2 · 次级', side: 'right', offset: 75 },
  ],
  ports: [{ id: 'primary', label: '初级 P1/P2', positive: 'p1', negative: 'p2' },
    { id: 'secondary', label: '次级 S1/S2', positive: 's1', negative: 's2', reference: true }],
  coupledPorts: ['primary', 'secondary'],
  parameters: [
    { id: 'primaryTurns', label: '初级匝数', unit: '匝', initial: 200, schema: z.number().int().min(1).max(10000) },
    { id: 'secondaryTurns', label: '次级匝数', unit: '匝', initial: 100, schema: z.number().int().min(1).max(10000) },
    { id: 'inductance', label: '初级电感', unit: 'H', timeScale: 'inductance', initial: 1, schema: z.number().positive() },
    { id: 'windingResistance', label: '每侧绕组电阻', unit: 'Ω', timeScale: 'resistance', initial: 1, schema: z.number().min(0.001) },
    { id: 'coupling', label: '耦合系数', unit: '', initial: 0.999, schema: z.number().min(0.01).max(0.9999) },
  ], Symbol: TransformerSymbol, buildDc: transformerModel,
  /** 保存两个绕组各自的电流，换块不重置磁能。 */
  buildTransient(context) { return transformerModel(context, context.previous?.ports); },
} satisfies PartDefinition;

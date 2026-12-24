import { z } from 'zod';
import { PartCategory } from '../categories';
import type { DcContext, PartDefinition, SymbolProps } from '../definition';

/** 电阻丝两端 A/B 与同一滑片的 C/D 两个接线柱。 */
function RheostatSymbol({ position = 0.5 }: SymbolProps) {
  const x = 25 + position * 46;
  return <svg viewBox="0 0 96 48"><path d="M0 24h20m56 0h20M20 18h56v12H20z" />
    <path d={`M${x} 30v8H32v10M${x} 38H64v10M${x - 3} 34l3-4 3 4`} /></svg>;
}

/**
 * 根据当前滑片位置计算各段阻值，供电气模型和实时读数共用。
 * @param totalResistance 电阻丝总阻值，单位 Ω。
 * @param position 从 A 到 B 的滑片位置，范围 0～100。
 * @returns 含 1 mΩ 接触电阻的左段、右段和滑片阻值。
 */
export function getRheostatResistances(totalResistance: number, position: number) {
  const ratio = position / 100, contactResistance = 0.001;
  return {
    left: totalResistance * ratio + contactResistance,
    right: totalResistance * (1 - ratio) + contactResistance,
    wiper: contactResistance,
  };
}

/** 分压与限流共用四端滑动变阻器；1 mΩ 接触电阻保证端点位置可求解。 */
export const rheostat = {
  type: 'rheostat', name: '滑动变阻器', category: PartCategory.Passive, prefix: 'RP', symbolHeight: 40,
  size: { width: 160, height: 110 },
  description: 'A/B 为电阻丝两端，C/D 接同一滑片；可作限流或分压接法。每段含 1 mΩ 接触电阻。',
  pins: [
    { id: 'a', label: 'A · 电阻丝左端', side: 'left' }, { id: 'b', label: 'B · 电阻丝右端', side: 'right' },
    { id: 'c', label: 'C · 滑片', side: 'bottom', offset: 100 / 3 },
    { id: 'd', label: 'D · 滑片', side: 'bottom', offset: 200 / 3 },
  ],
  ports: [
    { id: 'left', label: 'A → C 左段', positive: 'a', negative: 'c' },
    { id: 'right', label: 'C → B 右段', positive: 'c', negative: 'b' },
    { id: 'wiper', label: 'C → D 滑片', positive: 'c', negative: 'd' },
  ],
  parameters: [
    { id: 'resistance', label: '总阻值', unit: 'Ω', timeScale: 'resistance', initial: 100, schema: z.number().positive() },
    { id: 'position', label: '滑片位置（从 A 到 B）', unit: '%', initial: 50, liveControl: true,
      slider: { min: 0, max: 100, step: 1 }, schema: z.number().min(0).max(100) },
  ], Symbol: RheostatSymbol,
  /** 同一滑片位置用于图形和两段阻值。 */
  present(parameters) { return { symbol: { position: parameters.position! / 100 } }; },
  /** 各段各自报告电流，滑片分流由端点守恒汇合。 */
  buildDc({ index, node, value }: DcContext) {
    const { left, right, wiper } = getRheostatResistances(value('resistance'), value('position'));
    return { lines: [`rl${index} ${node('a')} ${node('c')} ${left}`,
      `rr${index} ${node('c')} ${node('b')} ${right}`, `rw${index} ${node('c')} ${node('d')} ${wiper}`],
    ports: { left: { resistance: left }, right: { resistance: right }, wiper: { resistance: wiper } } };
  },
} satisfies PartDefinition;

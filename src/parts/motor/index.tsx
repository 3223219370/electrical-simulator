import { z } from 'zod';
import type { CSSProperties } from 'react';
import { PartCategory } from '../categories';
import type { PartDefinition, SymbolProps } from '../definition';
import { resistivePins } from '../resistive';

/** 转子动画表示方向和运转状态；暂停时由工作台统一冻结。 */
function MotorSymbol({ speed = 0, running = false }: SymbolProps) {
  const style = { transformOrigin: '48px 16px', animationDuration: `${60 / Math.max(30, Math.min(600, Math.abs(speed)))}s`,
    animationDirection: speed < 0 ? 'reverse' : 'normal', animationPlayState: running && Math.abs(speed) > 1 ? 'running' : 'paused' } satisfies CSSProperties;
  return <svg viewBox="0 0 96 32"><path d="M0 16h33m30 0h33" /><circle cx="48" cy="16" r="15" />
    <g className="motor-rotor" style={style}><path d="M38 16h20M48 6v20" /><circle cx="48" cy="16" r="3" /></g></svg>;
}

/** 永磁直流电机的稳态电气/力矩平衡；不模拟转动惯量和启动加速过程。 */
export const motor = {
  type: 'motor', name: '小电动机', category: PartCategory.Electromagnetic, prefix: 'M', pins: resistivePins,
  description: '永磁直流电机稳态模型，含绕组电阻、反电动势、摩擦和负载转矩；支持反转及堵转，不模拟惯性。',
  parameters: [
    { id: 'resistance', label: '绕组电阻', unit: 'Ω', initial: 10, schema: z.number().positive() },
    { id: 'constant', label: '电机常数', unit: 'V·s/rad', initial: 0.02, schema: z.number().min(0.001).max(10) },
    { id: 'friction', label: '黏性摩擦系数', unit: 'N·m·s/rad', initial: 0.00001, schema: z.number().min(1e-7).max(1) },
    { id: 'load', label: '负载转矩', unit: 'N·m', initial: 0.001, liveControl: true, schema: z.number().nonnegative() },
  ], Symbol: MotorSymbol,
  /** 反电动势反馈到回路，负载增加时会改变真实电流，不只改变动画。 */
  buildDc({ index, node, value }) {
    const meter = `vp${index}`, current = `i(${meter})`, k = value('constant');
    const speed = `max(0,(${k}*abs(${current})-${value('load')})/${value('friction')})`;
    return { lines: [`${meter} ${node('a')} ma${index} 0`, `r${index} ma${index} mb${index} ${value('resistance')}`,
      `b${index} mb${index} ${node('b')} V=${k}*(${current}>0?1:-1)*${speed}`], currentVector: `i(${meter})` };
  },
  /** 由已求得的反电动势反算转速，不重复求解电机平衡。 */
  present(parameters, reading) {
    const speed = reading ? (reading.voltage - reading.current * parameters.resistance!) / parameters.constant! * 30 / Math.PI : 0;
    const stopped = Math.abs(speed) < 1;
    let state = '停止 / 堵转';
    if (!stopped) state = speed > 0 ? '正转' : '反转';
    return { symbol: { speed }, state,
      measurement: reading ? { label: '稳态转速', value: stopped ? 0 : speed, unit: 'rpm' } : undefined };
  },
} satisfies PartDefinition;

/** 仅对旋钮当前使用的输入支路做额外统计。 */
export type MeterAnalysis = 'voltage' | 'current' | 'frequency' | 'capacitance';
/** 单个真实采样窗口的仪表读数，不写入存档。 */
export interface MeterWindow {
  /** 有符号平均值，即直流分量。 */ mean: number;
  /** 去直流后的有效值。 */ ac: number;
  /** 相邻同向中点穿越的周期倒数。 */ frequency?: number;
  /** 已知测试电流下，以 i = C·dv/dt 拟合的电容。 */ capacitance?: number;
}

/** 先减首样本再积分，纯直流即使带很大偏置也不会被当作交流。 */
export function windowMoments(times: readonly number[], sample: (n: number) => number): MeterWindow {
  const first = sample(0), span = times.at(-1)! - times[0]!;
  let previous = 0, area = 0, square = 0;
  for (let n = 1; n < times.length; n++) {
    const next = sample(n) - first, dt = times[n]! - times[n - 1]!;
    area += dt * (previous + next) / 2;
    square += dt * (previous ** 2 + next ** 2) / 2;
    previous = next;
  }
  const offset = area / span;
  const mean = first + offset, ac = Math.sqrt(Math.max(0, square / span - offset ** 2));
  if (!Number.isFinite(mean) || !Number.isFinite(ac)) throw new Error('万用表窗口统计超出数值范围');
  return { mean, ac };
}

/** 用滞回重置配合线性插值；缺周期、幅度太小或周期不稳定时不报告频率。 */
function measureFrequency(times: number[], voltage: (n: number) => number): number | undefined {
  let low = Infinity, high = -Infinity;
  for (let n = 0; n < times.length; n++) { low = Math.min(low, voltage(n)); high = Math.max(high, voltage(n)); }
  if (high - low < .002) return undefined;
  const mid = (high + low) / 2, arm = mid - (high - low) * .1;
  let armed = voltage(0) < arm, last: number | undefined, sum = 0, cycles = 0, min = Infinity, max = 0;
  for (let n = 1; n < times.length; n++) {
    const v = voltage(n), prior = voltage(n - 1);
    if (v < arm) armed = true;
    if (!armed || prior >= mid || v < mid) continue;
    const t = times[n - 1]! + (mid - prior) / (v - prior) * (times[n]! - times[n - 1]!);
    if (last !== undefined) {
      const period = t - last;
      min = Math.min(min, period); max = Math.max(max, period); sum += period; cycles++;
    }
    last = t; armed = false;
  }
  return cycles && max <= min * 1.08 ? cycles / sum : undefined;
}

/** 对实际端口电压、电流积分；拒绝短路、无响应和以电阻性电流为主的被测件。 */
function measureCapacitance(times: number[], voltage: (n: number) => number, current: (n: number) => number) {
  let cross = 0, slope2 = 0, amps2 = 0;
  for (let n = 1; n < times.length; n++) {
    const dv = voltage(n) - voltage(n - 1), dt = times[n]! - times[n - 1]!;
    const i = -(current(n) + current(n - 1)) / 2;
    cross += i * dv; slope2 += dv * dv / dt; amps2 += i * i * dt;
  }
  if (!(cross > 0 && slope2 > 0 && amps2 > 0) || cross * cross < .90 * slope2 * amps2) return undefined;
  return cross / slope2;
}

/** 统计发生在 Worker 的原始时间轴上，不使用下采样后的画布帧。 */
export function analyzeMeter(analysis: MeterAnalysis, times: number[], voltage: (n: number) => number, current: (n: number) => number) {
  const result = windowMoments(times, analysis === 'current' ? current : voltage);
  if (analysis === 'frequency') result.frequency = measureFrequency(times, voltage);
  if (analysis === 'capacitance') result.capacitance = measureCapacitance(times, voltage, current);
  return result;
}

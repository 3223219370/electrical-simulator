import type { ResultType } from 'eecircuit-engine';
import type { Signal, SolveJob, Timeline, Trace } from './protocol';
import { analyzeMeter, windowMoments } from '../parts/multimeter/waveform';

const maxSamples = 640;

/** 验证引擎实际走完本段；失败产生的部分波形不作为成功结果发布。 */
function timeAxis(vectors: Map<string, number[]>, count: number, duration: number): number[] {
  if (!duration && count === 1) return [0];
  const times = vectors.get('time');
  if (!duration || !times || times.length !== count || count < 2) throw new Error('未取得完整的仿真时间轴');
  let previous = -1;
  for (const t of times) {
    if (!Number.isFinite(t) || t < 0 || t <= previous) throw new Error('引擎返回了无效或不递增的时间轴');
    previous = t;
  }
  if (Math.abs(previous - duration) > duration * 1e-8) throw new Error('瞬态求解提前中止，未到达指定时间');
  return times;
}

/** 外部向量必须完整；地电位由调用者显式使用常数零。 */
function samples(vectors: Map<string, number[]>, name: string, count: number) {
  const values = vectors.get(name);
  if (!values || values.length !== count) throw new Error(`ngspice 缺少完整读数：${name}`);
  return values;
}

/** 在原始自适应时间步上积分；只对传回画布的序列限长，保留真实首末样本。 */
function readTrace(signal: Signal, vectors: Map<string, number[]>, times: number[], selected: number[]): Trace {
  const count = times.length;
  const a = signal.positive === '0' ? null : samples(vectors, `v(${signal.positive})`, count);
  const b = signal.negative === '0' ? null : samples(vectors, `v(${signal.negative})`, count);
  const amps = signal.currentVector ? samples(vectors, signal.currentVector, count) : undefined;
  if (!amps && !signal.resistance) throw new Error(`${signal.id} 未定义支路电流测量方法`);
  const trace: Trace = { voltage: new Float64Array(selected.length), current: new Float64Array(selected.length) };
  const thermal = signal.thermalGlow;
  if (thermal) trace.thermalLoad = new Float64Array(selected.length);
  let thermalLoad = signal.initialThermalLoad ?? 0;
  let v2 = 0, i2 = 0, energy = 0, oldV = 0, oldI = 0, next = 0;
  for (let n = 0; n < count; n++) {
    const v = (a ? a[n]! : 0) - (b ? b[n]! : 0);
    const i = amps ? amps[n]! : v / signal.resistance!;
    const p = v * i;
    if (!Number.isFinite(p)) throw new Error(`${signal.id} 的电压、电流或功率超出范围`);
    const dt = times[n]! - (n ? times[n - 1]! : 0);
    if (n) {
      v2 += (oldV ** 2 + v ** 2) * dt / 2;
      i2 += (oldI ** 2 + i ** 2) * dt / 2;
      energy += (oldV * oldI + p) * dt / 2;
    }
    if (thermal) {
      // 峰值超过额定功率时仍会加热灯丝；显示饱和不改变升温与冷却的初态。
      const input = Math.max(0, p) / thermal.ratedPower;
      thermalLoad = count === 1 ? input : thermalLoad + (input - thermalLoad) * -Math.expm1(-dt / thermal.timeConstant);
      if (!Number.isFinite(thermalLoad)) throw new Error(`${signal.id} 的相对热负荷超出数值范围`);
    }
    if (n === selected[next]) {
      trace.voltage[next] = v;
      trace.current[next] = i;
      if (trace.thermalLoad) trace.thermalLoad[next] = thermalLoad;
      next++;
    }
    oldV = v;
    oldI = i;
  }
  if (count > 1) {
    if (signal.meterAnalysis) {
      const voltage = (n: number) => (a?.[n] ?? 0) - (b?.[n] ?? 0);
      trace.meterWindow = analyzeMeter(signal.meterAnalysis, times, voltage, (n) => amps?.[n] ?? voltage(n) / signal.resistance!);
    }
    const span = times[count - 1]! - times[0]!;
    trace.voltageRms = Math.sqrt(v2 / span);
    trace.currentRms = Math.sqrt(i2 / span);
    trace.meanPower = energy / span;
    if (![trace.voltageRms, trace.currentRms, trace.meanPower].every(Number.isFinite)) throw new Error(`${signal.id} 窗口统计超出范围`);
  }
  return trace;
}

/** 将真实 rawfile 的节点电压/支路电流转换为有方向的物理量。 */
export function buildTimeline(result: ResultType, job: SolveJob): Timeline {
  if (result.dataType !== 'real') throw new Error('需要实数直流或瞬态读数');
  const vectors = new Map(result.data.map((v) => [v.name.toLowerCase(), v.values]));
  const times = timeAxis(vectors, result.numPoints, job.duration);
  const size = Math.min(maxSamples, times.length);
  const selected = Array.from({ length: size }, (_, i) => size === 1 ? 0 : Math.round(i * (times.length - 1) / (size - 1)));
  let fields: Record<string, number> | undefined;
  if (job.fieldNodes && times.length > 1) {
    const cache = new Map([['0', 0]]);
    fields = Object.fromEntries(Object.entries(job.fieldNodes).map(([wire, node]) => {
      if (!cache.has(node)) {
        const values = samples(vectors, `v(${node})`, times.length);
        cache.set(node, windowMoments(times, (n) => values[n]!).ac);
      }
      return [wire, cache.get(node)!];
    }));
  }
  return { times: Float64Array.from(selected, (i) => times[i]!), fields, traces: job.signals.map((s) => readTrace(s, vectors, times, selected)) };
}

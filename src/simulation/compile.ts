import type { Circuit, SimulationMode } from '../circuit/document';
import type { DcContext } from '../parts/definition';
import type { Signal, SolveJob } from './protocol';
import { resolveNets, type NetBranch } from './nets';
import { compileRatings, type DamageMap } from './ratings';
import type { PartReading } from './view';

/** 每个元件记录一次读数到接线端子的映射，后续按渲染帧求线流。 */
export interface Branch {
  /** 文档中的元件编号。 */
  id: string;
  /** 电流流入的正端序号。 */
  positive: number;
  /** 电流流出的负端序号。 */
  negative: number;
}

/** 每个播放块最多覆盖最快源的四个周期；无交流时取电路自身的 RC/RL/LC 时间尺度。 */
function windowSeconds(branches: NetBranch[]): number {
  const scales = { frequency: 0, resistance: 0, capacitance: 0, inductance: 0 };
  for (const { part, definition } of branches) {
    for (const { id, timeScale } of definition.parameters) {
      if (timeScale) scales[timeScale] = Math.max(scales[timeScale], part.parameters[id]!);
    }
  }
  const { frequency: fastest, resistance: r, capacitance: c, inductance: l } = scales;
  const response = Math.max(r * c, r ? l / r : 0, Math.sqrt(l * c));
  const duration = fastest ? 4 / fastest : 4 * (response || 0.25);
  if (!Number.isFinite(duration) || !(duration / 512 > 0)) throw new Error('参数超出可表示的时间范围');
  return duration;
}

/** 仅接收注册表中的有限数值；所有网表标识符由内部序号生成。 */
function modelContext({ part, definition }: NetBranch, index: number, node: (pin: string) => string): DcContext {
  for (const field of definition.parameters) {
    if (!field.schema.safeParse(part.parameters[field.id]).success) throw new Error(`${part.id} 的“${field.label}”参数无效`);
  }
  return { index, node, value: (id) => {
    const value = part.parameters[id];
    if (!Number.isFinite(value)) throw new Error(`${part.id} 缺少有效的 ${id}`);
    return value!;
  } };
}

/** 编译电气版本一次，分块运行时只重建与初值或相位有关的网表行。 */
export function prepare(circuit: Circuit, mode: SimulationMode, damage: DamageMap) {
  const net = resolveNets(circuit, mode, damage);
  const branches: Branch[] = [];
  const signals: Signal[] = [];
  const elements = net.branches.map((branch, i) => {
    const { part, definition: model, pins: [a, b] } = branch;
    const context = modelContext(branch, i + 1, (pin) => net.node(part.id, pin));
    const dc = model.buildDc(context);
    if (!dc.currentVector && dc.resistance === undefined) throw new Error(`${part.id} 的二端模型未提供支路电流读法`);
    const { thermalGlow } = dc;
    if (thermalGlow && (!Number.isFinite(thermalGlow.ratedPower) || thermalGlow.ratedPower <= 0)) throw new Error(`${part.id} 的额定功率超出范围`);
    branches.push({ id: part.id, positive: net.contact({ partId: part.id, pinId: a }), negative: net.contact({ partId: part.id, pinId: b }) });
    signals.push({ id: part.id, positive: context.node(a), negative: context.node(b), currentVector: dc.currentVector,
      resistance: dc.resistance, thermalGlow });
    return { part, context, dc, model };
  });
  const duration = mode === 'transient' ? windowSeconds(net.branches) : 0;
  const ratings = net.branches.flatMap(({ part, definition }) => compileRatings(part, definition.parameters, mode));
  const vectors = new Set<string>();
  for (const { positive, negative, currentVector } of signals) {
    if (positive !== '0') vectors.add(`v(${positive})`);
    if (negative !== '0') vectors.add(`v(${negative})`);
    if (currentVector) vectors.add(currentVector);
  }
  /** 状态来自上一个真实采样点；冷启动默认无预充电、无线圈初始电流。 */
  function job(startTime: number, readings: Record<string, PartReading>): SolveJob {
    const step = duration / 512;
    if (duration && (!Number.isFinite(startTime + duration) || startTime + step === startTime)) {
      throw new Error('仿真时间已超出浮点精度，无法继续分辨采样点');
    }
    const lines = ['CircuitLab'];
    for (const { part, context, dc, model } of elements) {
      const reading = Object.hasOwn(readings, part.id) ? readings[part.id] : undefined;
      const stamp = duration && model.buildTransient ? model.buildTransient({ ...context, startTime, previous: reading }) : dc;
      lines.push(...stamp.lines);
    }
    // 分开写 .save，避免长网表超过 SPICE 单行长度。
    for (const vector of vectors) lines.push(`.save ${vector}`);
    lines.push(duration ? `.tran ${step} ${duration} 0 ${step} UIC` : '.op', '.end');
    return { netlist: lines.join('\n'), duration,
      signals: signals.map((s) => ({ ...s, initialThermalLoad: Object.hasOwn(readings, s.id) ? readings[s.id]?.thermalLoad : undefined })) };
  }
  return { net, branches, duration, job, ratings, noVectors: vectors.size === 0 };
}

/** 已解析的电气网络与可续算任务工厂。 */
export type Program = ReturnType<typeof prepare>;

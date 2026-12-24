import type { ThermalGlow } from '../parts/definition';
import type { MeterAnalysis, MeterWindow } from '../parts/multimeter/waveform';

/** 线程只接收数值和网表；不传入 React 组件或 Zustand 状态。 */
export interface Signal {
  /** 可选的仪表波形统计。 */ meterAnalysis?: MeterAnalysis;
  /** 用于精确报告坏向量所在的器件。 */
  id: string;
  /** 同一元件的测量端口，用于多绕组和多通道续算。 */
  portId: string;
  /** 正端的节点名；"0" 已知为零，不向引擎索取。 */
  positive: string;
  /** 负端的节点名。 */
  negative: string;
  /** 非欧姆支路的原生电流向量名。 */
  currentVector?: string;
  /** 欧姆支路的实际电阻。 */
  resistance?: number;
  /** 发光器件的额定耗散功率与热时间常数。 */
  thermalGlow?: ThermalGlow;
  /** 本块开始时的相对热负荷；可超过额定值 1。 */
  initialThermalLoad?: number;
}

/** 一次操作点或一段有限瞬态分析。 */
export interface SolveJob {
  /** 感应档按导线读取相对仿真零点的电位。 */ fieldNodes?: Record<string, string>;
  /** 可直接交给 ngspice 的网表。 */
  netlist: string;
  /** 按稳定顺序返回的二端元件测量定义。 */
  signals: Signal[];
  /** 0 表示直流，否则为要求求解至的本地时间（秒）。 */
  duration: number;
}

/** 实际求解样本的紧凑表示，显示时无需拷贝整段对象。 */
export interface Trace {
  /** 当前档位所需的原始波形统计。 */ meterWindow?: MeterWindow;
  /** 正端相对负端的电压。 */
  voltage: Float64Array;
  /** 流入正端的电流。 */
  current: Float64Array;
  /** 各采样点未经显示限幅的相对热负荷，供续算与绘制共用。 */
  thermalLoad?: Float64Array;
  /** 本块实测时间窗口上的电压有效值。 */
  voltageRms?: number;
  /** 本块实测时间窗口上的电流有效值。 */
  currentRms?: number;
  /** 本块实测时间窗口上的平均吸收功率。 */
  meanPower?: number;
}

/** 仅保留有限个真实样本（包含首末点），时间相对于本块起点。 */
export interface Timeline {
  /** 各导线相对参考点的交流电压有效值，V。 */ fields?: Record<string, number>;
  /** ngspice 返回的样本时刻，不假设等间隔。 */
  times: Float64Array;
  /** 顺序与任务 signals 一致。 */
  traces: Trace[];
}

/** Worker 单任务、单回复。失败不会附带旧读数。 */
export type SolveResponse =
  | { /** 工作点或瞬态时间线。 */ timeline: Timeline }
  | { /** 给用户的失败原因。 */ error: string };

import { create } from 'zustand';
import type { PortReading } from '../parts/ports';
import type { WiringTargets } from './wiringError';

/** 按元件定义的引脚顺序采用被动符号约定，电流流入正参考端为正。 */
export interface PartReading extends PortReading {
  /** 多端元件各支路读数；顶层读数对应第一个端口。 */
  ports?: Record<string, PortReading>;
}

/** 一份由仿真驱动的显示状态；画布、仪表和状态栏订阅同一帧。 */
export interface SimulationView {
  /** 仅在感应测量启用时发布导线的交流对地电位。 */ fields?: Record<string, number>;
  /** 运行状态。 */
  status: 'idle' | 'computing' | 'ready' | 'paused' | 'error';
  /** 诊断或状态补充说明。 */
  message: string;
  /** 当前接线错误能确定的元件与引脚，仅在对应电气会话中有效。 */
  wiringTargets?: WiringTargets;
  /** 当前采样点的物理时间，秒。 */
  time: number;
  /** 最近发布的元件读数；同一实验重算时保留，新实验、空画布或失败时清空。 */
  parts: Record<string, PartReading>;
  /** 与元件读数同帧保留或清空的 from → to 常规电流，A；无法唯一求出时省略。 */
  wires: Record<string, number>;
}

/** 与可撤销的项目文档分离，瞬态采样不触发历史记录或重新求解。 */
export const useSimulationView = create<SimulationView>(() => ({
  status: 'idle', message: '', time: 0, parts: {}, wires: {},
}));

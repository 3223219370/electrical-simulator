import { create } from 'zustand';

/** 按元件定义的引脚顺序采用被动符号约定，电流流入正参考端为正。 */
export interface PartReading {
  /** 两端电压，V。 */
  voltage: number;
  /** 支路电流，A。 */
  current: number;
  /** 瞬时吸收功率，W；负数表示向电路供能。 */
  power: number;
  /** 白炽灯由耗散功率得到的相对亮度，0 到 1。 */
  brightness?: number;
  /** 灯丝的相对热负荷，可超过 1；仅用于接续求解，界面取 brightness。 */
  thermalLoad?: number;
  /** 统计窗口的电压有效值，V。 */
  voltageRms?: number;
  /** 统计窗口的电流有效值，A。 */
  currentRms?: number;
  /** 统计窗口的平均有功功率，W。 */
  meanPower?: number;
}

/** 一份由仿真驱动的显示状态；画布、仪表和状态栏订阅同一帧。 */
export interface SimulationView {
  /** 运行状态。 */
  status: 'idle' | 'computing' | 'ready' | 'paused' | 'error';
  /** 诊断或状态补充说明。 */
  message: string;
  /** 当前采样点的物理时间，秒。 */
  time: number;
  /** 元件编号到工作点读数。 */
  parts: Record<string, PartReading>;
  /** 导线 from → to 方向的常规电流，A；无法从理想电路唯一求出时省略。 */
  wires: Record<string, number>;
}

/** 与可撤销的项目文档分离，瞬态采样不触发历史记录或重新求解。 */
export const useSimulationView = create<SimulationView>(() => ({
  status: 'idle', message: '', time: 0, parts: {}, wires: {},
}));

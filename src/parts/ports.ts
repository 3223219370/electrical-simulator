import type { SimulationMode } from '../circuit/document';
import type { PartDefinition } from './definition';
import type { MeterWindow } from './multimeter/waveform';

/** 一个可独立测量且满足端口电流守恒的二端支路。 */
export interface PartPort {
  /** 元件内稳定的端口编号，用于波形和储能续算。 */ id: string;
  /** 属性栏显示名称。 */ label: string;
  /** 电流流入端的引脚编号。 */ positive: string;
  /** 电流流出端的引脚编号。 */ negative: string;
  /** 各模式下的直流通路与理想电压约束。 */ connection?: Partial<Record<SimulationMode, 'open' | 'ideal-voltage'>>;
  /** 隔离绕组、差分探针允许以负端作为所在浮置网络的局部基准。 */ reference?: boolean;
  /** 固定插孔的保护电流，A；超过时由工作台断开整件仪器。 */ currentLimit?: number;
}

/** 可跨求解块传递的端口物理量；显示与模型消费同一份读数。 */
export interface PortReading {
  /** 已选测量档的窗口结果。 */ meterWindow?: MeterWindow;
  /** 正端相对负端的电压，V。 */ voltage: number;
  /** 流入正端的电流，A。 */ current: number;
  /** 瞬时吸收功率，W。 */ power: number;
  /** 相对亮度，0～1。 */ brightness?: number;
  /** 未限幅的热负荷，供续算。 */ thermalLoad?: number;
  /** 窗口电压有效值，V。 */ voltageRms?: number;
  /** 窗口电流有效值，A。 */ currentRms?: number;
  /** 窗口平均吸收功率，W。 */ meanPower?: number;
}

/** 二端旧元件自动形成主端口，保留原有引脚和存档标识。 */
export function partPorts(definition: PartDefinition): readonly PartPort[] {
  if (definition.groundPin !== undefined) return [];
  if (definition.ports) return definition.ports;
  const [a, b] = definition.pins;
  if (definition.pins.length !== 2 || !a || !b) throw new Error(`${definition.name} 未声明多端口模型`);
  return [{ id: 'main', label: '主端口', positive: a.id, negative: b.id, connection: definition.connection }];
}

import type { ComponentType } from 'react';
import type { ZodNumber } from 'zod';
import type { SimulationMode } from '../circuit/document';

/** 引脚标识用于电气连接；位置仅用于绘制符号。 */
export interface PinDefinition {
  /** 类型内稳定且唯一。 */
  id: string;
  /** 展示给用户的引脚名。 */
  label: string;
  /** 接线端子所在的一边。 */
  side: 'left' | 'right' | 'top' | 'bottom';
  /** 距边起点的百分比，默认居中。 */
  offset?: number;
}

/** 参数表单和存档读取使用同一条校验规则。 */
export interface NumberParameter {
  /** 存档字段名。 */
  id: string;
  /** 属性栏名称。 */
  label: string;
  /** 数值所用的基本单位。 */
  unit: string;
  /** 新实例的初始值。 */
  initial: number;
  /** 二值参数在画布与属性栏的 0/1 标签。 */
  toggleLabels?: readonly [string, string];
  /** 此控制量在运行中切换时，沿用当前时刻的储能与相位。 */
  liveControl?: boolean;
  /** 参数以基本单位参与显示窗口估算；触点通断电阻不作为负载时间尺度。 */
  timeScale?: 'frequency' | 'resistance' | 'capacitance' | 'inductance';
  /** 此参数是烧毁上限；数值以 V、A 或 W 保存，普通工作参数不要声明。 */
  rating?: 'voltage' | 'current' | 'power';
  /** 有限性、范围等约束。 */
  schema: ZodNumber;
}

/** 将单个实例翻译为网表时可用的局部信息。 */
export interface DcContext {
  /** 由编译器分配，用来生成合法且唯一的 SPICE 器件名。 */
  index: number;
  /** 取得指定引脚归属的电气节点。 */
  node: (pinId: string) => string;
  /** 读取实例参数的基本单位数值。 */
  value: (parameterId: string) => number;
}

/** 由器件模型提供的热发光参数，供显示端从耗散功率计算亮度。 */
export interface ThermalGlow {
  /** 达到额定亮度时的耗散功率，W。 */
  ratedPower: number;
  /** 一阶热响应的时间常数，秒。 */
  timeConstant: number;
}

/** 模型可以输出多个器件，以支持组合模块。 */
export interface DcModel {
  /** 当前实例的网表行。 */
  lines: string[];
  /** 引擎可直接返回的支路电流向量名（如电压源）。 */
  currentVector?: string;
  /** 线性电阻支路用端电压除以此值读取电流，无需额外探针。 */
  resistance?: number;
  /** 仅发光器件提供此显示模型。 */
  thermalGlow?: ThermalGlow;
}

/** 瞬态块从已播放时刻续算：储能量为电容端电压或电感支路电流。 */
export interface TransientContext extends DcContext {
  /** 这一段在整个仿真中的开始时间，单位秒。 */
  startTime: number;
  /** 同方向的上次端口读数；器件选择自己的储能量，冷启动没有读数。 */
  previous?: { /** 正端相对负端的电压，V。 */ voltage: number; /** 流入正端的电流，A。 */ current: number };
}

/** 符号只消费绘图需要的状态；元件库不传入实时数据。 */
export interface SymbolProps {
  /** 灯丝的相对亮度，范围 0～1。 */
  brightness?: number;
  /** 开关触点是否闭合。 */
  closed?: boolean;
}

/** 仓库内的元件扩展契约；画布和仿真均通过注册表访问。 */
export interface PartDefinition {
  /** 稳定存档类型名；重命名需要迁移旧文件。 */
  type: string;
  /** 元件库名称。 */
  name: string;
  /** 元件库展示分组。 */
  category: '电源' | '无源元件' | '控制与半导体' | '测量与参考';
  /** 用途以及影响读数的关键模型假设。 */
  description: string;
  /** 创建实例编号时使用的前缀。 */
  prefix: string;
  /** 二端支路按测量正端、负端排序；未实现多端口测量时拒绝其仿真。 */
  pins: readonly PinDefinition[];
  /** 用户可编辑的参数。 */
  parameters: readonly NumberParameter[];
  /** 当用户未放置地时，可用作直流参考点的引脚。 */
  referencePin?: string;
  /** 单端显式地的引脚编号；所有该类引脚共用节点 0，优先于备用参考端。 */
  groundPin?: string;
  /** 两端之间的特殊拓扑约束；未标记的模式只建立参考通路，不约束压差。 */
  connection?: Partial<Record<SimulationMode, 'open' | 'ideal-voltage'>>;
  /** 绘制在元件库和画布上的电路符号。 */
  Symbol: ComponentType<SymbolProps>;
  /** 根据引脚网络和参数生成此实例的直流模型。 */
  buildDc: (context: DcContext) => DcModel;
  /** 仅在时间域模型与直流不同的器件上实现。 */
  buildTransient?: (context: TransientContext) => DcModel;
}

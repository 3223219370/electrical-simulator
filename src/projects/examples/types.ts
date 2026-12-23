import type { SimulationMode } from '../../circuit/document';

/** 实例编号、注册类型、左上角坐标及实验刻意偏离默认值的参数。 */
type Placement = readonly [id: string, type: string, x: number, y: number, parameters?: Record<string, number>];
/** 一条无方向导线的两个端点。 */
type WireEnds = readonly [fromId: string, fromPin: string, toId: string, toPin: string];
/** 示例选择器的预览和建图共用同一条目。 */
export interface ProjectExample {
  /** 稳定的选择值，不写入用户文档。 */ id: string;
  /** 示例的中文名称。 */ name: string;
  /** 描述电路接法及可以观察的现象。 */ description: string;
  /** 载入后用于求解的模式。 */ mode: SimulationMode;
  /** 初始位置和器件。 */ parts: readonly Placement[];
  /** 按端子而不是位置保存的接线。 */ wires: readonly WireEnds[];
}

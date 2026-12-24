import { z } from 'zod';

/** 文件格式版本，不随应用版本变化。 */
export const DOCUMENT_VERSION = 1;
/** 未自定义颜色的导线使用同一默认配色。 */
export const DEFAULT_WIRE_COLOR = '#53757a';
/** 直流分析单一工作点；交流/时域保留器件储能和波形的时间信息。 */
export const simulationModes = ['dc', 'transient'] as const;
/** 项目所选的分析方式。 */
export type SimulationMode = typeof simulationModes[number];
const id = z.string().min(1);
const pointSchema = z.object({
  /** 画布横坐标。 */
  x: z.number(),
  /** 画布纵坐标。 */
  y: z.number(),
});
const terminalSchema = z.object({
  /** 电路内稳定的元件实例标识。 */
  partId: id,
  /** 元件定义内稳定的引脚标识，不使用引脚数组下标。 */
  pinId: id,
});
/** 手动指定的直线走廊，两个途经点按电路导线的 from → to 顺序保存。 */
const wireGuideSchema = z.object({
  /** 进入走廊的画布坐标。 */
  from: pointSchema,
  /** 离开走廊的画布坐标。 */
  to: pointSchema,
}).refine(({ from, to }) => (from.x === to.x) !== (from.y === to.y), '走线位置必须是非零长度的横段或竖段');
const instanceSchema = z.object({
  /** 实例编号，如 V1。 */
  id,
  /** 元件注册表中的稳定类型。 */
  type: id,
  /** 以基本单位保存的数值参数。 */
  parameters: z.record(id, z.number()),
});
const wireSchema = z.object({
  /** 每条导线独立编号，以支持编辑。 */
  id,
  /** 绘制起点，不表示电流方向。 */
  from: terminalSchema,
  /** 绘制终点。 */
  to: terminalSchema,
});

/** 项目文件的结构校验；元件类型、引脚及参数由项目读取层进一步校验。 */
export const documentSchema = z.object({
  /** 决定载入时采用的格式。 */
  version: z.literal(DOCUMENT_VERSION),
  /** 电气数据单独保存，移动元件不会使求解结果失效。 */
  circuit: z.object({
    /** 当前电路中的实例。 */
    parts: z.array(instanceSchema),
    /** 导通的引脚对。 */
    wires: z.array(wireSchema),
  }),
  /** 实例位置按实例编号索引。 */
  positions: z.record(id, pointSchema),
  /** 兼容旧存档；缺省为直流。 */
  mode: z.enum(simulationModes).optional(),
  /** 实例顺时针旋转角度，未记录的实例为零度。 */
  rotations: z.record(id, z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])).optional(),
  /** 每根导线的手动走线位置；不记录的线始终自动避障。 */
  wireGuides: z.record(id, z.array(wireGuideSchema).nonempty()).optional(),
  /** 导线自定义颜色独立于电气数据保存；旧存档缺省时使用默认颜色。 */
  wireColors: z.record(id, z.string().regex(/^#[0-9a-f]{6}$/i).toLowerCase()).optional(),
});

/** 可序列化、独立于编辑器的电路文件。 */
export type CircuitDocument = z.infer<typeof documentSchema>;
/** 求解器的电气输入，不包含画布状态。 */
export type Circuit = CircuitDocument['circuit'];
/** 电路中的一个元件。 */
export type PartInstance = z.infer<typeof instanceSchema>;
/** 可由导线连接的逻辑端点。 */
export type Terminal = z.infer<typeof terminalSchema>;
/** 画布坐标。 */
export type Point = z.infer<typeof pointSchema>;
/** 只用于布局，不生成电气节点或额外导线。 */
export type WireGuide = z.infer<typeof wireGuideSchema>;

/** 读取导线显示颜色，仅接受自身记录，避免导入的编号命中对象原型属性。 */
export function getWireColor(colors: CircuitDocument['wireColors'], id: string): string {
  return (colors && Object.hasOwn(colors, id) ? colors[id] : undefined) ?? DEFAULT_WIRE_COLOR;
}

/** 元组编码避免元件编号和引脚编号的拼接歧义。 */
export function terminalKey({ partId, pinId }: Terminal): string {
  return JSON.stringify([partId, pinId]);
}

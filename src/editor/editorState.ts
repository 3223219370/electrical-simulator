import type { CircuitDocument, Point, SimulationMode, Terminal } from '../circuit/document';
import type { DamageMap } from '../simulation/ratings';

/** 用户当前选择和可撤销的电路操作；求解状态由独立的运行模块持有。 */
export interface EditorState {
  /** 唯一可保存的工作文档。 */
  project: CircuitDocument;
  /** 更换实验、普通电气编辑或重试时递增；实际拨动开关保留储能。 */
  analysisEpoch: number;
  /** 新建、整理和加载后重新适配画布。 */
  viewportKey: number;
  /** 当前是否自动计算和播放。 */
  running: boolean;
  /** 当前实验中独立静音的电铃，不属于电气参数或项目存档。 */
  mutedBells: ReadonlySet<string>;
  /** 只改变指定电铃的声音，不重启求解或改变振铃动画。 */
  toggleBellMuted: (id: string) => void;
  /** 当前实验中的烧毁实例；不随项目文件保存。 */
  damage: DamageMap;
  /** 记录同一求解窗口中触发的烧毁。 */
  burnParts: (damage: DamageMap) => void;
  /** 恢复一件烧毁元件的模型，继续使用其接线和参数。 */
  repairPart: (id: string) => void;
  /** 选中的元件，与导线选择互斥。 */
  selectedId: string | null;
  /** 选中的导线。 */
  selectedWireId: string | null;
  /** 是否有可撤销的修改。 */
  canUndo: boolean;
  /** 是否有可重做的修改。 */
  canRedo: boolean;
  /** 替换为已验证的项目。 */
  replace: (project: CircuitDocument) => void;
  /** 清空当前文档，可撤销。 */
  clear: () => void;
  /** 切换当前分析模式。 */
  setMode: (mode: SimulationMode) => void;
  /** 暂停或继续计算与动画。 */
  setRunning: (running: boolean) => void;
  /** 失败后以当前文档从冷态重试。 */
  retry: () => void;
  /** 选择属性栏的元件。 */
  select: (id: string | null) => void;
  /** 选择导线。 */
  selectWire: (id: string | null) => void;
  /** 将注册元件添加至指定画布位置。 */
  add: (type: string, position: Point) => void;
  /** 建立引脚间的无向连接。 */
  connect: (from: Terminal, to: Terminal) => void;
  /** 将同一根万用表红表笔移至另一个插孔。 */ replugMeter: (id: string, target: string) => void;
  /** 开始一次拖动历史事务。 */
  beginMove: () => void;
  /** 应用拖动或键盘移动。 */
  move: (id: string, position: Point) => void;
  /** 一次性提交已经确认的走线布局，原始引用可复用已生成的路径。 */
  setWireLayout: (guides: CircuitDocument['wireGuides']) => void;
  /** 设置单根导线的显示颜色，不改变电气连接或重启仿真。 */
  setWireColor: (id: string, color: string) => void;
  /** 将单根导线的颜色和走线作为一次编辑恢复默认，其余导线保持原样。 */
  resetWire: (id: string) => void;
  /** 将整次拖动合并为一次撤销。 */
  endMove: () => void;
  /** 提交参数表单或开关的值。 */
  setParameter: (id: string, field: string, value: number) => void;
  /** 将此元件的参数作为一次编辑恢复到注册表的默认值。 */
  resetPartParameters: (id: string) => void;
  /** 当前元件顺时针旋转 90 度。 */
  rotateSelection: () => void;
  /** 移除选中项；元件的所有关联线同时移除。 */
  removeSelection: () => void;
  /** 将当前元件的参数和布局复制到当前页面的剪贴板。 */
  copySelection: () => void;
  /** 复制后移除当前元件及关联线；删除可撤销。 */
  cutSelection: () => void;
  /** 粘贴为独立元件并选中，整次操作只产生一条撤销记录。 */
  pasteSelection: () => void;
  /** 直接创建选中元件的副本，不改变剪贴板。 */
  duplicateSelection: () => void;
  /** 重新规划元件布局。 */
  arrange: () => void;
  /** 撤销一步。 */
  undo: () => void;
  /** 重做一步。 */
  redo: () => void;
}

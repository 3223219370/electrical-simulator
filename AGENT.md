# CircuitLab 仓库导览

CircuitLab 是一个纯前端电路仿真工作台。用户从元件库摆放和接线，在右侧编辑参数、查看仪表读数和波形，可载入示例或导入、导出项目。应用使用 React、TypeScript、Vite，无后端服务；布线与仿真分别在浏览器 Worker 中运行。

首次接手时，从 [`src/main.tsx`](src/main.tsx) 进入，在 [`src/app/Workbench.tsx`](src/app/Workbench.tsx) 找到工具栏、元件库、画布、属性栏和仿真控制器。先确定要改变的是**电路连接、画布布局、仿真行为还是显示**，再进入对应模块。

## 模块地图


| 目录或入口                                          | 职责                                                                                   | 常见修改入口                                                                                     |
| --------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `src/app/`                                          | 工作台组装、全局样式、快捷键和状态栏。`SimulationController` 将编辑状态交给仿真 Hook。 | `Workbench.tsx`、`workbench.css`、`useEditorShortcuts.ts`                                        |
| `src/circuit/`                                      | 电路文档类型及校验、连接端点、纯文档编辑操作。                                         | `document.ts`、`edit.ts`                                                                         |
| `src/parts/`                                        | 元件契约、符号、引脚、参数、网表模型和统一注册。                                       | `definition.ts`、`registry.ts`、各元件目录                                                       |
| `src/editor/`                                       | Zustand 编辑状态与撤销重做；用 React Flow 展示元件、线路和交互。                       | `store.ts`、`history.ts`、`CircuitCanvas.tsx`、`Palette.tsx`、`PartNode.tsx`                     |
| `src/editor/canvas/`                                | 画布几何、异步避障、导线拖动、跨线桥和电子流动画。                                     | `geometry.ts`、`useCanvasRouting.ts`、`routing.worker.ts`、`CircuitWire.tsx`、`ElectronFlow.tsx` |
| `src/editor/inspector/`、`src/editor/measurements/` | 参数输入、单位换算、元件与导线读数、损坏提示和 uPlot 波形。                            | `ParameterField.tsx`、`Readings.tsx`、`DamageNotice.tsx`、`units.ts`、`Scope.tsx`                |
| `src/editor/toolbar/`                               | 模式、运行、示例、文件、画布操作和通用设置；`ProjectActions.tsx` 位于上一层。          | `WorkbenchToolbar.tsx`、`SimulationControls.tsx`、`CanvasActions.tsx`、`GeneralSettings.tsx`     |
| `src/projects/`                                     | 示例工厂、本机草稿、JSON 导入校验与导出。                                              | `example.ts`、`parseProject.ts`、`localProject.ts`、`projectFile.ts`                             |
| `src/simulation/`                                   | 电气网络、网表、求解通信、时域播放、读数与过载判断。                                   | `useSimulation.ts`、`nets.ts`、`compile.ts`、`playback.ts`、`ratings.ts`                         |

依赖版本以 `pnpm-lock.yaml` 为准。上表描述的是各依赖在本项目中承担的职责，不是这些库的完整能力。

## 数据归属与主流程

- **项目文档**：`CircuitDocument` 是可保存的数据。`circuit` 内是元件实例和端点连接；`positions`、`rotations`、`wireGuides` 是布局。导线连接由 `partId + pinId` 决定，屏幕上的线重叠、相交或移动不会产生电气连接。
- **编辑状态**：`useEditor` 是文档的写入口。添加、接线、参数修改、重置、删除等统一通过 store 提交，`ProjectHistory` 保存可撤销的文档快照。选中状态、运行状态、损坏和读数不写进存档。布局变化不换电路引用，不应重启求解。
- **仿真视图**：`useSimulationView` 发布状态、仿真时间、逐元件读数和带符号的线电流。画布、属性栏和工具栏消费结果，不在组件内重复计算电气行为。损坏由 `useEditor.damage` 持有，替换项目时重置，修复不改变原参数或接线。
- **单位**：`PartInstance.parameters` 按 V、Ω、F 等基本单位保存。`units.ts` 负责工程单位，`ParameterField.tsx` 负责输入换算和校验；切换单位只改变显示，提交时才转回基本单位。元件默认值来自定义的 `initial`，新建和重置复用同一来源。

```text
编辑：元件库 / 画布 / 属性栏 → useEditor → CircuitDocument → React Flow 投影
布线：位置、旋转、引脚、走线约束 → 布线 Worker → 路径、圆角和跨线桥
仿真：Circuit + 模式 + 损坏 → 电气网络 → 网表 → 求解 Worker → 播放与读数
```

### 画布和布线

`CircuitCanvas.tsx` 将文档投影成节点与边。`geometry.ts` 和 `PartTerminals.tsx` 统一节点尺寸、旋转后的端子和命中位置。自动整理用 `layout.ts` 的 Dagre 布局；它改的是坐标，并清除手动走线约束，而不改接线。

`useCanvasRouting.ts` 管理走线预览和提交，`useWireRoutes.ts` 把几何交给 `routing.worker.ts`，由 libavoid WASM 做正交避障。`bridges.ts` 负责圆角、跨线桥与命中缺口。松手后要等当前请求的有效路径，才将手动约束写入 `wireGuides`；过期回包不能覆盖当前画布。

`ElectronFlow.tsx` 共用一套动画时钟，`WireFlowArrows.tsx` 让箭头沿实际 SVG 路径移动。线电流的正向由文档 `from → to` 定义，电子方向与常规电流相反。速度随电流变化；暂停冻结已显示的位置，未知、零电流或极小漏电不显示流动。不要用连线绘制方向推断电子方向。

### 仿真和额定参数

1. `useSimulation.ts` 根据电路、运行状态和实验代次管理会话。`nets.ts` 将理想导线相连的端子归并成电气节点，并检查参考点和冲突。未接任何导线的元件不参与求解，无导线时显示「待接线」；此规则不屏蔽已接线电路的悬浮或约束冲突。
2. `compile.ts` 调元件模型生成 SPICE 网表。`workerClient.ts` 经 `protocol.ts` 向 `solver.worker.ts` 发送任务，后者使用 eecircuit-engine 的 ngspice WASM。`dc` 求直流工作点，`transient` 求时域采样，工具栏的 AC 入口对应时域模式。两个 Worker 的输入不包含 React 组件或 Zustand 实例。
3. `timeline.ts` 处理采样和窗口统计，`playback.ts` 负责播放、暂停和接续，`readFrame.ts` 组装读数并按端点电流守恒计算线电流。理想导线内部有冗余环路时，单根线的电流可能无法唯一确定，应保持未知。
4. 元件可在参数上声明 `rating: 'voltage' | 'current' | 'power'`。`ratings.ts` 统一比较直流工作点，或已播放完整时域窗口的有效值、平均有功功率。过载后支路开路并重新求解，属性栏显示触发读数；修复恢复原模型，仍超额就会再次损坏。灯泡声明额定电压，LED 和保险丝声明额定电流；保险丝的 `damageLabel` 使用熔断用语。

`parts/ports.ts` 定义多端口，每个端口都有稳定编号、正负端和测量读法。`nets.ts` 按端口建立拓扑，`referenceNetwork.ts` 为隔离绕组及未用探针选择局部参考；磁耦合不当作导线。`compile.ts` 每个元件只生成一次模型、每个端口生成一组读数；`PartReading.ports` 保存全部端口，顶层量沿用第一个端口以兼容二端元件。瞬态续算传回各绕组自己的电流。多用电表 Ω 档的供能检查会同时考虑电气连接和 `coupledPorts` 声明的磁耦合。

### 项目与本机设置

- `example.ts` 提供四个基础示例，`examples/school.ts` 包含滑动分压、变压器双通道测量、光控继电器、电阻测量、三极管 hFE 和电磁执行器实验。示例和项目文件使用同一 `CircuitDocument`。
- 项目手动保存使用 `localStorage` 键 `circuitlab.project`，便携交换用 JSON。`parseProject.ts` 校验版本、参数和元件、导线、布局引用，验证通过后才替换画布。文档版本当前是 `1`；不要把运行读数、损坏、Worker 状态或 SVG 路径加入档案。
- 字号是浏览器级偏好，入口在 `GeneralSettings.tsx`，独立使用 `circuitlab.font-size`，默认 16 px；它不随项目一起导出。

## 如何增加元件

1. 在 `src/parts/<type>/index.tsx` 参考 `resistor` 或 `lamp` 定义一个 `satisfies PartDefinition` 的对象。使用稳定的 `type` 和引脚 ID；二端元件按测量正端、负端声明引脚，以基本单位定义参数、默认值与校验。
2. 提供 `Symbol` 和 `buildDc`，需要时实现 `buildTransient`（例如电容与电感用上一帧读数保留初态）。模型给出求解语句，并以 `currentVector` 或线性电阻值声明电流读法。额定值通过 `rating` 声明，灯泡亮度这类显示模型通过契约传递。
3. 使用 `categories.ts` 的分类枚举。数值参数可声明 `choices` 档位或 `slider` 滑块，运行中可改变的控制量用 `liveControl` 保留当前时刻的储能。`present` 从参数和读数派生仪器读数、动作状态与符号属性，不另外保存一份运行状态。
4. 多引脚器材声明 `ports`，`buildDc` 的 `ports` 返回对应端口的电流读法；需要磁耦合时声明 `coupledPorts`。`buildTransient` 从 `previous.ports` 读取各自储能。提供与符号匹配的 `symbolHeight`，引线会使用相同尺寸；画布端子 ID 始终稳定。
5. 将定义加入 `registry.ts` 的 `parts`。元件库、画布、表单、导入校验和仿真都从同一注册表获得定义，普通元件不应需要给这些模块逐处加类型分支。

多用电表的量程、插孔、测试激励和读数规则在 `parts/multimeter/`，实体机身、旋钮、换孔和 NCV 感应范围在 `editor/multimeter/`。NCV 只感应附近已布出的导线，不增加电气连接。独立的 NPN/PNP 三极管可接入 hFE 座。旧表的 V/A/Ω 档位由项目导入边界迁移，旧 A 档红表笔改接 20A。

当前共 30 种器材，支持二端元件、多端口组合模型和单端地符号。面包板插孔仍未实现：需要另外明确内部导通与插接数据，不能只加符号或把空间重叠当成电气连接。电机为稳态反电动势模型，电铃为 RL 与阈值模型，继电器无机械延时/滞回，变压器无磁饱和；这些限制保留在各器材描述中。

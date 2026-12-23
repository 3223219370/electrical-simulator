import { DOCUMENT_VERSION, type CircuitDocument, type SimulationMode } from '../circuit/document';
import { acSource } from '../parts/ac-source';
import { ammeter } from '../parts/ammeter';
import { capacitor } from '../parts/capacitor';
import { dcSource } from '../parts/dc-source';
import { diode } from '../parts/diode';
import { ground } from '../parts/ground';
import { lamp, lampRatedVoltage } from '../parts/lamp';
import { createPart } from '../parts/registry';
import { resistance, resistivePins } from '../parts/resistive';
import { resistor } from '../parts/resistor';
import { manualSwitch } from '../parts/switch';

/** 实例编号、注册类型、左上角坐标及实验刻意偏离默认值的参数。 */
type Placement = readonly [id: string, type: string, x: number, y: number, parameters?: Record<string, number>];
/** 一条无方向导线的两个端点。 */
type WireEnds = readonly [fromId: string, fromPin: string, toId: string, toPin: string];
/** 示例选择器的预览和建图共用同一条目。 */
interface ProjectExample {
  /** 稳定的选择值，不写入用户文档。 */
  id: string;
  /** 示例的中文名称。 */
  name: string;
  /** 描述电路接法及可以观察的现象。 */
  description: string;
  /** 载入后用于求解的模式。 */
  mode: SimulationMode;
  /** 初始位置和器件。 */
  parts: readonly Placement[];
  /** 按端子而不是位置保存的接线。 */
  wires: readonly WireEnds[];
}

const [{ id: a }, { id: b }] = resistivePins;
const [{ id: plus }, { id: minus }] = dcSource.pins;
const closed = { closed: 1 };

const series: ProjectExample = {
  id: 'series', name: '串联灯泡', mode: 'dc',
  description: '12 V 电源驱动 10 Ω 灯泡和 20 Ω 电阻，两者流过相同的 0.40 A 电流。',
  parts: [['V1', dcSource.type, 216, 240], ['LP1', lamp.type, 96, 60], ['R1', resistor.type, 336, 60]],
  wires: [['V1', plus, 'LP1', a], ['LP1', b, 'R1', a], ['R1', b, 'V1', minus]],
};

const parallel: ProjectExample = {
  id: 'parallel', name: '开关控制并联支路', mode: 'dc',
  description: '电阻支路持续通电。闭合 S1 接通并联灯泡，观察 AM1 测得的总电流如何变化。',
  parts: [
    ['V1', dcSource.type, 300, 384], ['AM1', ammeter.type, 36, 216],
    ['R1', resistor.type, 372, 48], ['S1', manualSwitch.type, 264, 216],
    ['LP1', lamp.type, 480, 216, { [lampRatedVoltage.id]: dcSource.parameters[0].initial }],
  ],
  wires: [
    ['V1', plus, 'AM1', a], ['AM1', b, 'R1', a], ['AM1', b, 'S1', a],
    ['S1', b, 'LP1', a], ['LP1', b, 'R1', b], ['LP1', b, 'V1', minus],
  ],
};

const rc: ProjectExample = {
  id: 'rc', name: 'RC 充放电', mode: 'transient',
  description: 'S1 初始闭合，C1 经 R1 充电；断开 S1 后，电容通过 R2 放电。观察 C1 的端电压。',
  parts: [
    ['V1', dcSource.type, 276, 420], ['S1', manualSwitch.type, 48, 60, closed],
    ['R1', resistor.type, 264, 60, { [resistance.id]: 1000 }], ['C1', capacitor.type, 516, 60],
    ['R2', resistor.type, 516, 228, { [resistance.id]: 2200 }], ['GND1', ground.type, 624, 420],
  ],
  wires: [
    ['V1', plus, 'S1', a], ['S1', b, 'R1', a], ['R1', b, 'C1', a], ['C1', a, 'R2', a],
    ['C1', b, 'R2', b], ['R2', b, 'V1', minus], ['V1', minus, 'GND1', 'g'],
  ],
};

const rectifier: ProjectExample = {
  id: 'rectifier', name: '半波整流与滤波', mode: 'transient',
  description: 'D1 只让正半周为负载供电。闭合 S1 将滤波电容并到 R1 两端，比较输出纹波。',
  parts: [
    ['VAC1', acSource.type, 240, 372], ['D1', diode.type, 48, 48], ['R1', resistor.type, 384, 48],
    ['S1', manualSwitch.type, 264, 204], ['C1', capacitor.type, 492, 204], ['GND1', ground.type, 612, 372],
  ],
  wires: [
    ['VAC1', plus, 'D1', 'anode'], ['D1', 'cathode', 'R1', a], ['R1', a, 'S1', a],
    ['S1', b, 'C1', a], ['C1', b, 'R1', b], ['R1', b, 'VAC1', minus], ['VAC1', minus, 'GND1', 'g'],
  ],
};

/** 默认电路位于首位；选择器和初始画布不会各自维护另一份示例。 */
export const projectExamples = [series, parallel, rc, rectifier] as const;

/** 每次载入都创建独立的元件、参数、接线及坐标，避免编辑污染下一次载入。 */
export function createProjectExample(example: ProjectExample): CircuitDocument {
  const parts = example.parts.map(([id, type, , , overrides]) => {
    const part = createPart(type, id);
    Object.assign(part.parameters, overrides);
    return part;
  });
  const wires = example.wires.map(([fromId, fromPin, toId, toPin], index) => ({
    id: `w${index + 1}`,
    from: { partId: fromId, pinId: fromPin },
    to: { partId: toId, pinId: toPin },
  }));
  return {
    version: DOCUMENT_VERSION, mode: example.mode, circuit: { parts, wires },
    positions: Object.fromEntries(example.parts.map(([id, , x, y]) => [id, { x, y }])),
  };
}

/** 独立的初始项目：12 V 电源、10 Ω 灯泡和 20 Ω 电阻串联。 */
export function createExample(): CircuitDocument {
  return createProjectExample(series);
}

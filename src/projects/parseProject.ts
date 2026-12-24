import { z } from 'zod';
import { documentSchema, terminalKey, type CircuitDocument, type PartInstance } from '../circuit/document';
import { dcSource } from '../parts/dc-source';
import { lamp } from '../parts/lamp';
import { getPart } from '../parts/registry';
import { resistance } from '../parts/resistive';
import { resistor } from '../parts/resistor';
import { migrateLegacyMeters } from '../parts/multimeter/legacy';

const { circuit, positions } = documentSchema.shape;
const wire = circuit.shape.wires.element;
// 存档边界要报告拼错的字段。复用领域定义的类型、版本、模式及旋转角度约束。
const fileSchema = documentSchema.extend({
  circuit: circuit.extend({
    parts: circuit.shape.parts.element.strict().array(),
    wires: wire.extend({ from: wire.shape.from.strict(), to: wire.shape.to.strict() }).strict().array(),
  }).strict(),
  positions: z.record(positions.keyType, positions.valueType.strict()),
}).strict();

// 最初的 V1 已要求这三个字段；只有后来增加的参数才能从注册表补齐。
const originalParameters = new Map([
  [dcSource.type, dcSource.parameters[0].id], [lamp.type, resistance.id], [resistor.type, resistance.id],
]);

/** 拒绝未知参数和无效值，在已解析的副本上补齐旧存档没有的新参数。 */
function normalizePart(part: PartInstance): Set<string> {
  const { parameters, pins } = getPart(part.type);
  const known = new Set(parameters.map((field) => field.id));
  for (const key of Object.keys(part.parameters)) {
    if (!known.has(key)) throw new Error(`${part.id} 含有未知参数：${key}`);
  }
  for (const field of parameters) {
    if (!Object.hasOwn(part.parameters, field.id)) {
      if (originalParameters.get(part.type) === field.id) throw new Error(`${part.id} 缺少“${field.label}”参数`);
      part.parameters[field.id] = field.initial;
    }
    if (!field.schema.safeParse(part.parameters[field.id]).success) {
      throw new Error(`${part.id} 的“${field.label}”参数无效`);
    }
  }
  return new Set(pins.map((pin) => pin.id));
}

/** 导线无方向：允许分支共用端子，拒绝重复编号、自接和重复的端点对。 */
function validateWires(wires: CircuitDocument['circuit']['wires'], pins: Map<string, Set<string>>): void {
  const ids = new Set<string>();
  const connections = new Set<string>();
  for (const { id, from, to } of wires) {
    if (ids.has(id)) throw new Error(`导线编号重复：${id}`);
    ids.add(id);
    for (const end of [from, to]) {
      if (!pins.get(end.partId)?.has(end.pinId)) throw new Error(`导线 ${id} 引用了不存在的端子 ${end.partId}.${end.pinId}`);
    }
    const first = terminalKey(from);
    const second = terminalKey(to);
    if (first === second) throw new Error(`导线 ${id} 的两个端点相同`);
    const pair = JSON.stringify([first, second].sort());
    if (connections.has(pair)) throw new Error(`导线 ${id} 重复连接同一对端子`);
    connections.add(pair);
  }
}

/** 校验结构及全部跨对象引用，成功时返回独立文档，不改动输入或当前画布。 */
export function parseProject(input: unknown): CircuitDocument {
  const parsed = fileSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.join('.') || '项目';
    if (issue?.code === 'unrecognized_keys') throw new Error(`${path} 含有未知字段：${issue.keys.join('、')}`);
    throw new Error(`${path} 的格式、数值或版本不受支持`);
  }
  const project = parsed.data;
  migrateLegacyMeters(project);
  const pins = new Map<string, Set<string>>();
  for (const part of project.circuit.parts) {
    if (pins.has(part.id)) throw new Error(`元件编号重复：${part.id}`);
    if (!Object.hasOwn(project.positions, part.id)) throw new Error(`${part.id} 缺少画布位置`);
    pins.set(part.id, normalizePart(part));
  }
  for (const id of Object.keys(project.positions)) {
    if (!pins.has(id)) throw new Error(`画布位置引用了不存在的元件：${id}`);
  }
  for (const id of Object.keys(project.rotations ?? {})) {
    if (!pins.has(id)) throw new Error(`旋转角度引用了不存在的元件：${id}`);
  }
  validateWires(project.circuit.wires, pins);
  const wireIds = new Set(project.circuit.wires.map((wire) => wire.id));
  for (const id of Object.keys(project.wireGuides ?? {})) {
    if (!wireIds.has(id)) throw new Error(`走线位置引用了不存在的导线：${id}`);
  }
  for (const id of Object.keys(project.wireColors ?? {})) {
    if (!wireIds.has(id)) throw new Error(`颜色设置引用了不存在的导线：${id}`);
  }
  return project;
}

/** 本机草稿和便携文件共用 JSON 解码、版本迁移和语义校验。 */
export function parseProjectText(text: string): CircuitDocument {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error('文件不是有效的 JSON，请选择 CircuitLab 项目文件', { cause: error });
  }
  return parseProject(data);
}

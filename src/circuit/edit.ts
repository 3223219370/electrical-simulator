import { terminalKey, type CircuitDocument, type Point, type Terminal } from './document';
import { createPart, getPart } from '../parts/registry';

/** 加入一个带新编号、独立初始参数的元件。 */
export function appendPart(project: CircuitDocument, type: string, position: Point) {
  const { prefix } = getPart(type);
  const ids = new Set(project.circuit.parts.map((part) => part.id));
  let index = 1;
  while (ids.has(prefix + index)) index++;
  const part = createPart(type, prefix + index);
  return {
    ...project, positions: { ...project.positions, [part.id]: position },
    circuit: { ...project.circuit, parts: [...project.circuit.parts, part] },
  };
}

/** 只允许一个引脚对之间存在一根线；反向绘制等价。 */
export function appendWire(project: CircuitDocument, from: Terminal, to: Terminal): CircuitDocument {
  const a = terminalKey(from);
  const b = terminalKey(to);
  if (a === b) return project;
  const duplicate = project.circuit.wires.some((wire) => {
    const p = terminalKey(wire.from);
    const q = terminalKey(wire.to);
    return (p === a && q === b) || (p === b && q === a);
  });
  if (duplicate) return project;
  const wire = { id: crypto.randomUUID(), from, to };
  return { ...project, circuit: { ...project.circuit, wires: [...project.circuit.wires, wire] } };
}

/** 删除元件及其布局和导线，存档不会保留悬空引用。 */
export function removePart(project: CircuitDocument, id: string): CircuitDocument {
  const positions = { ...project.positions };
  const rotations = { ...project.rotations };
  delete positions[id];
  delete rotations[id];
  const wires = project.circuit.wires.filter((wire) => wire.from.partId !== id && wire.to.partId !== id);
  return {
    ...project, positions, rotations, ...remainingWireSettings(project, wires),
    circuit: {
      parts: project.circuit.parts.filter((part) => part.id !== id),
      wires,
    },
  };
}

/** 删除实体时统一清理关联导线的走线和颜色，其余导线的设置保持原样。 */
export function remainingWireSettings(project: CircuitDocument, wires: CircuitDocument['circuit']['wires']) {
  const ids = new Set(wires.map((wire) => wire.id));
  const guides = Object.entries(project.wireGuides ?? {}).filter(([id]) => ids.has(id));
  const colors = Object.entries(project.wireColors ?? {}).filter(([id]) => ids.has(id));
  return {
    wireGuides: guides.length ? Object.fromEntries(guides) : undefined,
    wireColors: colors.length ? Object.fromEntries(colors) : undefined,
  };
}

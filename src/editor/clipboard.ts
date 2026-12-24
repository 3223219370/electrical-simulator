import type { CircuitDocument, PartInstance, Point } from '../circuit/document';
import { appendPart } from '../circuit/edit';

/** 单个元件的复制快照；不包含接线、读数、损坏或静音状态。 */
export interface PartClipboard {
  /** 复制时的元件类型与参数。 */
  part: PartInstance;
  /** 复制时的位置，作为后续粘贴的起点。 */
  position: Point;
  /** 复制时的旋转角度。 */
  rotation: NonNullable<CircuitDocument['rotations']>[string];
}

// 偏移两个现有画布网格，保留吸附位置并让新元件露出可拖动的区域。
const pasteOffset = 24;

/** 固定复制时的参数和布局；未选择元件时返回空快照。 */
export function readPartClipboard(project: CircuitDocument, selectedId: string | null): PartClipboard | null {
  const part = project.circuit.parts.find((item) => item.id === selectedId);
  if (!part) return null;
  return {
    part: { ...part, parameters: { ...part.parameters } },
    position: { ...project.positions[part.id]! },
    rotation: project.rotations?.[part.id] ?? 0,
  };
}

/** 复用新增元件的编号规则；连续粘贴逐格错开，每份参数独立且不复制接线。 */
export function appendClipboardPart(project: CircuitDocument, clipboard: PartClipboard): CircuitDocument {
  const occupied = Object.values(project.positions);
  let position = clipboard.position;
  for (let attempt = 0; attempt <= occupied.length; attempt++) {
    position = { x: position.x + pasteOffset, y: position.y + pasteOffset };
    if (!occupied.some((point) => point.x === position.x && point.y === position.y)) break;
  }
  const next = appendPart(project, clipboard.part.type, position);
  const added = next.circuit.parts.at(-1)!;
  const parts = next.circuit.parts.map((part) => part === added
    ? { ...part, parameters: { ...clipboard.part.parameters } } : part);
  return {
    ...next,
    circuit: { ...next.circuit, parts },
    rotations: { ...next.rotations, [added.id]: clipboard.rotation },
  };
}

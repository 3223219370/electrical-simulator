import type { Circuit, CircuitDocument, Terminal } from '../../circuit/document';
import { Jack } from './dial';

export const redInputs: readonly string[] = [Jack.Amp, Jack.Milli, Jack.Sense];
/** 每根实际接线只登记它占用的插孔，允许两表笔直接短接。 */
export function attachedLeads(wires: Circuit['wires'], meterId: string): Map<string, string[]> {
  const leads = new Map<string, string[]>();
  for (const wire of wires) for (const end of [wire.from, wire.to]) {
    if (end.partId !== meterId) continue;
    const list = leads.get(end.pinId) ?? [];
    list.push(wire.id); leads.set(end.pinId, list);
  }
  return leads;
}
/** 只有唯一的红色表笔可以直接换孔，多根线不猜测应移动哪一根。 */
export function movableRed(leads: ReadonlyMap<string, string[]>): string | undefined {
  const connected = redInputs.filter((pin) => leads.has(pin));
  const pin = connected[0];
  return pin && connected.length === 1 && leads.get(pin)?.length === 1 ? pin : undefined;
}
/** 移动单个端点，保留另一端、线号及颜色；原线段的手动走线不适用于新位置。 */
export function replugMeter(project: CircuitDocument, id: string, target: string): CircuitDocument {
  const leads = attachedLeads(project.circuit.wires, id);
  const from = movableRed(leads);
  if (!from || from === target || !redInputs.includes(target)) return project;
  const wireId = leads.get(from)![0]!;
  const move = (end: Terminal) => end.partId === id && end.pinId === from ? { ...end, pinId: target } : end;
  const wires = project.circuit.wires.map((wire) => wire.id === wireId ? { ...wire, from: move(wire.from), to: move(wire.to) } : wire);
  const wireGuides = { ...project.wireGuides };
  delete wireGuides[wireId];
  return { ...project, circuit: { ...project.circuit, wires }, wireGuides: Object.keys(wireGuides).length ? wireGuides : undefined };
}

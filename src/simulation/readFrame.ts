import type { Program } from './compile';
import type { Timeline } from './protocol';
import type { PartReading } from './view';

/** 一帧测量：支路按元件方向，导线按端点守恒；地的电流以流入公共参考点为正。 */
export function readFrame(program: Program, timeline: Timeline, index: number, start: number) {
  const parts: Record<string, PartReading> = Object.create(null);
  const wires: Record<string, number> = Object.create(null);
  const injections = new Float64Array(program.net.size);
  program.branches.forEach((branch, i) => {
    const trace = timeline.traces[i]!;
    const voltage = trace.voltage[index]!;
    const current = trace.current[index]!;
    const thermalLoad = trace.thermalLoad?.[index];
    const reading = { voltage, current, power: voltage * current, thermalLoad, meterWindow: trace.meterWindow,
      brightness: thermalLoad === undefined ? undefined : Math.min(1, thermalLoad),
      voltageRms: trace.voltageRms, currentRms: trace.currentRms, meanPower: trace.meanPower };
    if (!parts[branch.id]) parts[branch.id] = { ...reading, ports: branch.multiple ? Object.create(null) : undefined };
    if (branch.multiple) parts[branch.id]!.ports![branch.portId] = reading;
    injections[branch.positive] = injections[branch.positive]! - current;
    injections[branch.negative] = injections[branch.negative]! + current;
  });
  // 子树内支路净注入即割边的唯一电流；即使上游有冗余回路，割边仍可测。
  for (const { child, parent, bridge } of program.net.postorder) {
    const sum = injections[child]!;
    injections[parent] = injections[parent]! + sum;
    if (!bridge) continue;
    const current = bridge.from === child ? sum : -sum;
    if (bridge.ground) parts[bridge.id] = { voltage: 0, current, power: 0 };
    else wires[bridge.id] = current;
  }
  return { parts, wires, fields: timeline.fields, time: start + timeline.times[index]! };
}

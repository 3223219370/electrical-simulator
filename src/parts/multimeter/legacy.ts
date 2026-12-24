import type { CircuitDocument } from '../../circuit/document';
import { multimeter } from './index';
import { dialKey, Jack, MeterFunction as F, MultimeterMode, rangeFor, type DialStop } from './dial';

/** 原版的 mode=0/1/2 表使用同一对 a/b 引脚；仅在导入已复制的旧文档时换算一次。 */
export function migrateLegacyMeters(project: CircuitDocument): void {
  const amps = new Set<string>();
  const ac = project.mode === 'transient';
  for (const part of project.circuit.parts) {
    if (part.type !== multimeter.type || dialKey in part.parameters || !('mode' in part.parameters)) continue;
    let stop: DialStop;
    switch (part.parameters.mode) {
      case MultimeterMode.Voltage: stop = ac ? rangeFor(F.Vac, 750) : rangeFor(F.Vdc, 1000); break;
      case MultimeterMode.Current: stop = rangeFor(ac ? F.Iac : F.Idc, 20); amps.add(part.id); break;
      case MultimeterMode.Resistance: stop = rangeFor(F.Ohm, 2000); break;
      default: throw new Error(`${part.id} 的旧万用表档位无效`);
    }
    delete part.parameters.mode;
    part.parameters[dialKey] = stop.id;
  }
  for (const wire of project.circuit.wires) {
    for (const end of [wire.from, wire.to]) {
      if (amps.has(end.partId) && end.pinId === Jack.Sense) end.pinId = Jack.Amp;
    }
  }
}

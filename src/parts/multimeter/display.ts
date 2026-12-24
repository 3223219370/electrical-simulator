import type { PartReading } from '../../simulation/view';
import { Jack, MeterFunction as F, needsWaveform, redJack, type DialStop } from './dial';
import { meterPins } from './model';
import { redInputs } from './probes';

/** 面板和检查器对同一个电气状态的显示。 */
export interface MeterDisplay {
  /** 液晶读数或状态码。 */ text: string;
  /** 当前显示单位。 */ unit?: string;
  /** 接线指导或状态原因。 */ note: string;
  /** 蜂鸣器与指示灯的逻辑状态。 */ alarm?: boolean;
}
/** 一次显示需要的外部条件，不保存派生的测量值。 */
export interface DisplayInput {
  /** 旋钮位置。 */ stop: DialStop;
  /** 按引脚索引的实际接线。 */ leads: ReadonlyMap<string, string[]>;
  /** 当前有效仿真结果。 */ reading?: PartReading;
  /** 是否使用时域求解。 */ transient: boolean;
  /** 感应区或单表笔所在网络的最大交流电位。 */ field?: number;
  /** 当前实验的求解或仪表保护错误。 */ error?: string;
}
const open: MeterDisplay = { text: 'OL', note: '开路或超出当前量程' };
/** 手动量程决定单位和小数位；超过范围不能截成满表值。 */
function numeric(stop: DialStop, value: number, note: string): MeterDisplay {
  if (!Number.isFinite(value) || (stop.limit && Math.abs(value) > stop.limit * (1 + 1e-9))) return open;
  const fullScale = (stop.limit ?? 0) / stop.scale;
  let digits = stop.fn === F.Diode ? 3 : 0;
  if (fullScale > 0 && fullScale < 750) digits = Math.max(0, 3 - Math.floor(Math.log10(fullScale)));
  const text = (value / stop.scale).toFixed(digits);
  return { text: Number(text) === 0 ? (0).toFixed(digits) : text, unit: stop.unit, note };
}
/** 显示接错或未插的表笔；不把未接线的分流孔电流当作测量。 */
function checkLeads({ stop, leads }: DisplayInput): MeterDisplay | undefined {
  if (stop.fn === F.Gain) {
    if (![Jack.Base, Jack.Collector, Jack.Emitter].every((pin) => leads.has(pin))) return { text: '—', note: `将 ${stop.polarity} 管 E、B、C 接到同名测试座` };
    return;
  }
  const red = redJack(stop), label = meterPins.find((pin) => pin.id === red)!.label;
  if (redInputs.some((pin) => pin !== red && leads.has(pin))) return { text: 'LEAd', note: `红表笔应换到 ${label} 孔` };
  if (stop.fn === F.Live) {
    if (leads.has(Jack.Com)) return { text: 'LEAd', note: '单极识别：拔下 COM 表笔，只接 VΩ' };
    if (!leads.has(red)) return { text: '—', note: '用 VΩ 红表笔接触待测节点' };
    return;
  }
  if (leads.has(red) && leads.has(Jack.Com)) return;
  const disconnected = [F.Ohm, F.Continuity, F.Diode, F.Cap].includes(stop.fn);
  return { text: disconnected ? 'OL' : '—', note: `黑表笔接 COM，红表笔接 ${label}` };
}
/** 仿真零点是单极测量的参考；NCV 只报告定性结果。 */
function fieldDisplay(field: number | undefined): MeterDisplay {
  if (field === undefined) return { text: '—', note: '等待导线的交流电位' };
  if (field < 12) return { text: 'EF 0', note: '未检出交流电场（教学阈值 12 V）' };
  return { text: field >= 50 ? 'EF HI' : 'EF Lo', note: '检出交流电场 · 相对仿真参考点', alarm: true };
}
/** 将真实采样转换为当前档位的显示；错误、关机或接错孔时不沿用旧读数。 */
export function meterDisplay(input: DisplayInput): MeterDisplay {
  const { stop, reading, transient, field, error } = input;
  if (stop.fn === F.Off) return { text: '', note: '已关机' };
  if (error) return { text: 'Err', note: error };
  const wiring = stop.fn === F.Ncv ? undefined : checkLeads(input);
  if (wiring) return wiring;
  if (needsWaveform(stop.fn) && !transient) return { text: '—', note: '此档需要时域采样，请切换到 AC / 时域' };
  if (stop.fn === F.Ncv || stop.fn === F.Live) return fieldDisplay(field);
  const ports = reading?.ports;
  if (!ports) return { text: '—', note: '等待读数' };
  if (stop.fn === F.Gain) {
    const base = ports[Jack.Base], collector = ports[Jack.Collector], sign = stop.polarity === 'NPN' ? 1 : -1;
    if (!base || !collector || base.voltage * sign < .35 || base.voltage * sign > 1.1
      || -base.current * sign < 1e-8 || -collector.current * sign <= 0) return { text: 'OL', note: '检查管型与 E、B、C 的接线' };
    return numeric(stop, collector.current / base.current, '直流电流增益 |Ic / Ib|');
  }
  const sample = ports[redJack(stop)];
  if (!sample) return { text: '—', note: '等待有效端口采样' };
  const { current, voltage, meterWindow: wave } = sample;
  switch (stop.fn) {
    case F.Ohm: case F.Continuity: {
      const ohms = current < -1e-12 ? -voltage / current : Infinity;
      if (ohms < 0 || (stop.fn === F.Continuity && ohms > 2000)) return open;
      const beep = stop.fn === F.Continuity && ohms <= 50;
      return { ...numeric(stop, ohms, beep ? '导通（≤ 50 Ω）' : '断电网络的两端电阻'), alarm: beep };
    }
    case F.Diode: return current < -1e-6 && voltage >= 0 ? numeric(stop, voltage, '正向压降') : open;
    case F.Hz: return wave?.frequency ? numeric(stop, wave.frequency, '由同向过零周期测得') : { text: '—', note: '未检测到稳定的重复周期' };
    case F.Cap: return wave?.capacitance ? numeric(stop, wave.capacitance, '由测试电流与充放电波形测得') : { text: 'OL', note: '请接入断电、放电后的独立电容' };
    case F.Vac: case F.Iac: return wave ? numeric(stop, wave.ac, '交流有效值（已去直流分量）') : { text: '—', note: '等待完整采样窗口' };
    default: return numeric(stop, wave?.mean ?? (stop.fn === F.Idc ? current : voltage), '有符号直流分量');
  }
}

/** 旧存档的三档参数，数值不可重排；只在导入边界转换为新旋钮档位。 */
export enum MultimeterMode {
  /** 原电压档。 */ Voltage = 0,
  /** 原电流档。 */ Current = 1,
  /** 原电阻档。 */ Resistance = 2,
}

/** 旋钮功能；同一功能的各个手动量程共享测量规则。 */
export enum MeterFunction {
  /** 关机。 */ Off = 'OFF',
  /** 非接触感应。 */ Ncv = 'NCV',
  /** 直流电压。 */ Vdc = 'V⎓',
  /** 交流电压。 */ Vac = 'V~',
  /** 单极火线识别。 */ Live = 'LIVE',
  /** 交流电流。 */ Iac = 'A~',
  /** 直流电流。 */ Idc = 'A⎓',
  /** 共射电流增益。 */ Gain = 'hFE',
  /** 电容。 */ Cap = 'F',
  /** 频率。 */ Hz = 'Hz',
  /** 通断。 */ Continuity = '通断',
  /** 二极管正向压降。 */ Diode = '二极管',
  /** 电阻。 */ Ohm = 'Ω',
}

/** 四个表笔插孔与独立的三极管测试座；a/b 保留原有 VΩ/COM 端子编号。 */
export enum Jack {
  /** 电压、电阻等共用红孔。 */ Sense = 'a',
  /** 黑色公共端。 */ Com = 'b',
  /** 小电流红孔。 */ Milli = 'ma',
  /** 大电流红孔。 */ Amp = '20a',
  /** 测试座发射极。 */ Emitter = 'e',
  /** 测试座基极。 */ Base = 'base',
  /** 测试座集电极。 */ Collector = 'c',
}

/** 每个旋钮位置独立保存编号，顺序只决定面板刻度角度。 */
export interface DialStop {
  /** 稳定存档编号。 */ id: number;
  /** 测量功能。 */ fn: MeterFunction;
  /** 面板与属性栏共用的量程文字。 */ label: string;
  /** 基本单位表示的满量程。 */ limit?: number;
  /** LCD 一个显示单位对应的基本单位。 */ scale: number;
  /** LCD 上的工程单位。 */ unit: string;
  /** hFE 测试座的供电方向。 */ polarity?: 'NPN' | 'PNP';
}

const F = MeterFunction;
/** 数值档位的编号固定，不依赖数组下标。 */
function range(id: number, fn: MeterFunction, limit: number, scale: number, unit: string): DialStop {
  return { id, fn, limit, scale, unit, label: `${Number((limit / scale).toPrecision(6))} ${unit}` };
}
/** 无手动数值量程的功能档。 */
function fixed(id: number, fn: MeterFunction, unit = ''): DialStop {
  return { id, fn, label: fn, scale: 1, unit };
}

export const dialStops: readonly DialStop[] = [
  fixed(10, F.Off), fixed(11, F.Ncv),
  range(20, F.Vdc, .2, .001, 'mV'), range(21, F.Vdc, 2, 1, 'V'), range(22, F.Vdc, 20, 1, 'V'),
  range(23, F.Vdc, 200, 1, 'V'), range(24, F.Vdc, 1000, 1, 'V'),
  range(30, F.Vac, 750, 1, 'V'), range(31, F.Vac, 200, 1, 'V'), range(32, F.Vac, 20, 1, 'V'), range(33, F.Vac, 2, 1, 'V'),
  fixed(40, F.Live), range(41, F.Iac, .2, .001, 'mA'), range(42, F.Iac, 20, 1, 'A'),
  range(50, F.Idc, 20, 1, 'A'), range(51, F.Idc, .2, .001, 'mA'),
  { ...fixed(60, F.Gain), label: 'NPN', polarity: 'NPN' }, { ...fixed(61, F.Gain), label: 'PNP', polarity: 'PNP' },
  range(70, F.Cap, 20e-9, 1e-9, 'nF'), range(71, F.Cap, 200e-9, 1e-9, 'nF'), range(72, F.Cap, 20e-6, 1e-6, 'µF'),
  range(73, F.Cap, 200e-6, 1e-6, 'µF'), range(74, F.Cap, .002, .001, 'mF'), range(80, F.Hz, 2000, 1000, 'kHz'),
  fixed(81, F.Continuity, 'Ω'), fixed(82, F.Diode, 'V'),
  range(90, F.Ohm, 200, 1, 'Ω'), range(91, F.Ohm, 2000, 1000, 'kΩ'), range(92, F.Ohm, 20000, 1000, 'kΩ'),
  range(93, F.Ohm, 200000, 1000, 'kΩ'), range(94, F.Ohm, 20e6, 1e6, 'MΩ'), range(95, F.Ohm, 200e6, 1e6, 'MΩ'),
];
const byId = new Map(dialStops.map((stop) => [stop.id, stop]));
export const dialKey = 'dial';

/** 导入边界已校验；内部错误不能静默改用别的量程。 */
export function dialAt(id: number | undefined): DialStop {
  const stop = id === undefined ? undefined : byId.get(id);
  if (!stop) throw new Error('多用电表量程无效');
  return stop;
}
/** 默认档位及历史项目迁移按物理含义查找，不依赖刻度顺序。 */
export function rangeFor(fn: MeterFunction, limit?: number, polarity?: DialStop['polarity']): DialStop {
  const stop = dialStops.find((entry) => entry.fn === fn && entry.limit === limit && entry.polarity === polarity);
  if (!stop) throw new Error(`缺少万用表档位：${fn}`);
  return stop;
}
/** 通断及测试源档需要被测网络断开其他电源。 */
export function usesTestSource(fn: MeterFunction): boolean {
  return [F.Ohm, F.Continuity, F.Diode, F.Cap, F.Gain].includes(fn);
}
/** 依靠周期波形或内部交流激励的档位不能从直流工作点得出读数。 */
export function needsWaveform(fn: MeterFunction): boolean {
  return [F.Vac, F.Iac, F.Hz, F.Ncv, F.Live, F.Cap].includes(fn);
}
/** 电流档必须使用与量程相符的独立分流孔。 */
export function redJack(stop: DialStop): Jack {
  if (stop.fn === F.Idc || stop.fn === F.Iac) return stop.limit === 20 ? Jack.Amp : Jack.Milli;
  return Jack.Sense;
}

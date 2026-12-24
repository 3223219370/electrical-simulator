import type { PartInstance } from '../circuit/document';
import { acSource } from './ac-source';
import { ammeter } from './ammeter';
import { capacitor } from './capacitor';
import { dcSource } from './dc-source';
import type { PartDefinition } from './definition';
import { diode } from './diode';
import { ground } from './ground';
import { inductor } from './inductor';
import { lamp } from './lamp';
import { resistor } from './resistor';
import { manualSwitch } from './switch';
import { spdtSwitch } from './switch/spdt';
import { battery, batteryPack, realSource } from './battery';
import { rheostat } from './rheostat';
import { resistanceBox } from './resistance-box';
import { fuse } from './fuse';
import { relay } from './relay';
import { thermistor } from './thermistor';
import { photoresistor } from './photoresistor';
import { led } from './led';
import { transformer } from './transformer';
import { electromagnet } from './electromagnet';
import { motor } from './motor';
import { bell } from './bell';
import { voltmeter } from './voltmeter';
import { galvanometer } from './galvanometer';
import { multimeter } from './multimeter';
import { transistor } from './transistor';
import { oscilloscope } from './oscilloscope';

/** 新增元件的唯一登记入口；列表顺序也是元件库的显示顺序。 */
export const parts: readonly PartDefinition[] = [
  battery, batteryPack, dcSource, realSource, acSource,
  resistor, lamp, rheostat, resistanceBox, capacitor, inductor,
  manualSwitch, spdtSwitch, fuse, relay, diode, led, transistor, thermistor, photoresistor,
  transformer, electromagnet, motor, bell,
  ammeter, voltmeter, galvanometer, multimeter, oscilloscope, ground,
];

const byType = new Map(parts.map((part) => [part.type, part]));
if (byType.size !== parts.length) throw new Error('元件注册表中存在重复类型');

/** 从已知类型取定义；对未知存档类型给出可定位的错误。 */
export function getPart(type: string): PartDefinition {
  const definition = byType.get(type);
  if (!definition) throw new Error(`未注册的元件类型：${type}`);
  return definition;
}

/** 每个实例获得自己的参数对象，默认值只由定义提供。 */
export function createPart(type: string, id: string): PartInstance {
  const { parameters } = getPart(type);
  return { id, type, parameters: Object.fromEntries(parameters.map((p) => [p.id, p.initial])) };
}

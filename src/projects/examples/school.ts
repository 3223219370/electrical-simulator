import { acSource } from '../../parts/ac-source';
import { batteryPack } from '../../parts/battery';
import { bell } from '../../parts/bell';
import { electromagnet } from '../../parts/electromagnet';
import { fuse } from '../../parts/fuse';
import { led } from '../../parts/led';
import { motor } from '../../parts/motor';
import { multimeter } from '../../parts/multimeter';
import { dialKey, Jack, MeterFunction, rangeFor } from '../../parts/multimeter/dial';
import { oscilloscope } from '../../parts/oscilloscope';
import { photoresistor } from '../../parts/photoresistor';
import { relay } from '../../parts/relay';
import { resistanceBox } from '../../parts/resistance-box';
import { resistor } from '../../parts/resistor';
import { rheostat } from '../../parts/rheostat';
import { manualSwitch } from '../../parts/switch';
import { transformer } from '../../parts/transformer';
import { transistor } from '../../parts/transistor';
import { voltmeter } from '../../parts/voltmeter';
import type { ProjectExample } from './types';

const divider: ProjectExample = {
  id: 'rheostat-divider', name: '滑动变阻器分压', mode: 'dc',
  description: '电池组接 A/B，电压表接 C/B；调节滑片位置，观察分压变化。C/D 是同一滑片的两个接线柱。',
  parts: [['BP1', batteryPack.type, 48, 264], ['RP1', rheostat.type, 264, 72], ['VM1', voltmeter.type, 480, 264]],
  wires: [
    ['BP1', 'positive', 'RP1', 'a'], ['RP1', 'b', 'BP1', 'negative'],
    ['RP1', 'c', 'VM1', 'a'], ['VM1', 'b', 'RP1', 'b'],
  ],
};

const transformerScope: ProjectExample = {
  id: 'transformer-scope', name: '变压器与双通道示波器', mode: 'transient',
  description: '初/次级匝数比 2:1；CH1 测初级、CH2 测次级。选中 OSC1 同时观察两路电压，修改次级匝数比较。',
  parts: [
    ['VAC1', acSource.type, 48, 240], ['T1', transformer.type, 264, 72],
    ['R1', resistor.type, 504, 72, { resistance: 100 }], ['OSC1', oscilloscope.type, 504, 288],
  ],
  wires: [
    ['VAC1', 'positive', 'T1', 'p1'], ['T1', 'p2', 'VAC1', 'negative'],
    ['T1', 's1', 'R1', 'a'], ['R1', 'b', 'T1', 's2'],
    ['OSC1', 'a1', 'T1', 'p1'], ['OSC1', 'b1', 'T1', 'p2'],
    ['OSC1', 'a2', 'T1', 's1'], ['OSC1', 'b2', 'T1', 's2'],
  ],
};

const lightRelay: ProjectExample = {
  id: 'light-relay', name: '光控继电器与 LED', mode: 'dc',
  description: '提高 RL1 的照度使线圈电流达到 3 mA，继电器触点闭合，另一条电源回路点亮串有 330 Ω 限流电阻的 LED。',
  parts: [
    ['BP1', batteryPack.type, 48, 288], ['RL1', photoresistor.type, 48, 72],
    ['K1', relay.type, 288, 72, { pickupCurrent: 0.003 }], ['BP2', batteryPack.type, 504, 456],
    ['R1', resistor.type, 504, 72, { resistance: 330 }], ['LED1', led.type, 504, 264],
  ],
  wires: [
    ['BP1', 'positive', 'RL1', 'a'], ['RL1', 'b', 'K1', 'a'], ['K1', 'b', 'BP1', 'negative'],
    ['BP2', 'positive', 'K1', 'c'], ['K1', 'd', 'R1', 'a'], ['R1', 'b', 'LED1', 'anode'],
    ['LED1', 'cathode', 'BP2', 'negative'],
  ],
};

const ohmmeter: ProjectExample = {
  id: 'ohmmeter', name: '多用电表测电阻', mode: 'dc',
  description: '断电电阻箱只接多用电表，Ω 档由内部电池提供测试电流；改变电阻箱档位比较读数，断开表笔显示 OL。',
  parts: [['MM1', multimeter.type, 72, 72, { [dialKey]: rangeFor(MeterFunction.Ohm, 2000).id }], ['RB1', resistanceBox.type, 384, 144]],
  wires: [['MM1', Jack.Sense, 'RB1', 'a'], ['MM1', Jack.Com, 'RB1', 'b']],
};

const actuators: ProjectExample = {
  id: 'electromagnetic-actuators', name: '开关控制电磁执行器', mode: 'dc',
  description: '闭合 S1，电磁铁吸合、电机转动、电铃振铃。提高电机负载观察堵转；把 FU1 额定电流调低可演示熔断。',
  parts: [
    ['BP1', batteryPack.type, 48, 432], ['S1', manualSwitch.type, 48, 72], ['FU1', fuse.type, 264, 72, { ratedCurrent: 1 }],
    ['EM1', electromagnet.type, 504, 72], ['M1', motor.type, 504, 240], ['BZ1', bell.type, 504, 432],
  ],
  wires: [
    ['BP1', 'positive', 'S1', 'a'], ['S1', 'b', 'FU1', 'a'], ['FU1', 'b', 'EM1', 'a'],
    ['EM1', 'a', 'M1', 'a'], ['M1', 'a', 'BZ1', 'a'], ['EM1', 'b', 'M1', 'b'],
    ['M1', 'b', 'BZ1', 'b'], ['BZ1', 'b', 'BP1', 'negative'],
  ],
};

const gainTest: ProjectExample = {
  id: 'meter-bjt-gain', name: '万用表测三极管 hFE', mode: 'dc',
  description: '测试座给 NPN 管提供偏置，由实际基极和集电极电流测得增益。改成 PNP 时也需切换表的管型。',
  parts: [['MM1', multimeter.type, 72, 144, { [dialKey]: rangeFor(MeterFunction.Gain, undefined, 'NPN').id }], ['Q1', transistor.type, 420, 48]],
  wires: [['MM1', Jack.Emitter, 'Q1', 'e'], ['MM1', Jack.Base, 'Q1', 'b'], ['MM1', Jack.Collector, 'Q1', 'c']],
};

/** 中学实验按接线任务组织，模型限制保留在各器材说明中。 */
export const schoolExamples = [divider, transformerScope, lightRelay, ohmmeter, gainTest, actuators] as const;

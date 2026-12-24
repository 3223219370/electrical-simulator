import { terminalKey, type Circuit, type PartInstance, type SimulationMode, type Terminal } from '../circuit/document';
import type { PartDefinition } from '../parts/definition';
import { partPorts, type PartPort } from '../parts/ports';
import { getPart } from '../parts/registry';
import type { DamageMap } from './ratings';
import { referenceNodes } from './referenceNetwork';
import { analyzeWires, type Link } from './wireGraph';

/** 一件器材只生成一次网表，可包含多个独立测量端口。 */
export interface NetElement {
  /** 文档实例。 */ part: PartInstance;
  /** 元件注册定义。 */ definition: PartDefinition;
  /** 各端口的拓扑与测量方向。 */ ports: readonly PartPort[];
}

/** 每个端口分别参与拓扑检查和端点电流守恒。 */
export interface NetBranch {
  /** 所属文档实例。 */ part: PartInstance;
  /** 所属器材的模型定义。 */ definition: PartDefinition;
  /** 本支路的端子和约束。 */ port: PartPort;
  /** 正端已实际接线；未插入的测试源不检查外部供能。 */ positiveConnected: boolean;
}

/** 登记器材引脚与端口；孤立未使用的附加通道可以在自身负端定零。 */
function collectElements(circuit: Circuit, preferSourceReference: boolean) {
  const connected = new Set(circuit.wires.flatMap(({ from, to }) => [from.partId, to.partId]));
  const contacts = new Set(circuit.wires.flatMap(({ from, to }) => [terminalKey(from), terminalKey(to)]));
  const pins = new Map<string, number>();
  const elements: NetElement[] = [];
  const branches: NetBranch[] = [];
  const anchors: number[] = [];
  const sourceAnchors: number[] = [];
  const grounds: { /** 地符号实例。 */ id: string; /** 接线端序号。 */ pin: number }[] = [];
  const ids = new Set<string>();
  for (const part of circuit.parts) {
    if (ids.has(part.id)) throw new Error(`${part.id} 的元件编号重复`);
    ids.add(part.id);
    if (!connected.has(part.id)) continue;
    const definition = getPart(part.type);
    for (const pin of definition.pins) {
      const key = terminalKey({ partId: part.id, pinId: pin.id });
      if (pins.has(key)) throw new Error(`${part.id} 的引脚重复：${pin.id}`);
      const index = pins.size;
      pins.set(key, index);
      if (pin.id === definition.groundPin) grounds.push({ id: part.id, pin: index });
      if (pin.id === definition.referencePin) (preferSourceReference && definition.source ? sourceAnchors : anchors).push(index);
    }
    if (definition.groundPin !== undefined) {
      if (definition.pins.length !== 1 || definition.pins[0]?.id !== definition.groundPin) {
        throw new Error(`${part.id} 的地符号必须声明唯一的接地端子`);
      }
      continue;
    }
    const ports = partPorts(definition);
    const portIds = new Set<string>();
    const used = new Set<string>();
    for (const port of ports) {
      if (portIds.has(port.id)) throw new Error(`${part.id} 的端口编号重复：${port.id}`);
      portIds.add(port.id);
      const a = terminalKey({ partId: part.id, pinId: port.positive });
      const b = terminalKey({ partId: part.id, pinId: port.negative });
      if (a === b || !pins.has(a) || !pins.has(b)) throw new Error(`${part.id} 的端口 ${port.id} 引脚无效`);
      used.add(port.positive); used.add(port.negative);
      if (port.reference || (!contacts.has(a) && !contacts.has(b))) anchors.push(pins.get(b)!);
      branches.push({ part, definition, port, positiveConnected: contacts.has(a) });
    }
    if (used.size !== definition.pins.length) throw new Error(`${part.id} 有未定义电流路径的引脚`);
    elements.push({ part, definition, ports });
  }
  // 单极测电时，未插线的 COM 不能抢占被测电源的中性点。
  return { pins, elements, branches, anchors: [...sourceAnchors, ...anchors], grounds };
}

/** 先归并导线，再建立端口网络；布局坐标从不参与电气连接判断。 */
export function resolveNets(circuit: Circuit, mode: SimulationMode, damage: DamageMap, preferSourceReference = false) {
  const { pins, elements, branches, anchors, grounds } = collectElements(circuit, preferSourceReference);
  const links: Link[] = [];
  const reference = grounds.length ? pins.size : anchors[0];
  if (reference === undefined) throw new Error('请添加参考地，或接入带参考端的电源/测量仪器');
  /** 从稳定端子标识取得用于 KCL 的接线索引。 */
  function contact(terminal: Terminal) {
    const index = pins.get(terminalKey(terminal));
    if (index === undefined) throw new Error(`不存在的端子：${terminal.partId}.${terminal.pinId}`);
    return index;
  }
  const wireIds = new Set<string>();
  for (const { id, from, to } of circuit.wires) {
    if (wireIds.has(id)) throw new Error(`导线编号重复：${id}`);
    wireIds.add(id);
    links.push({ id, ground: false, from: contact(from), to: contact(to) });
  }
  for (const { id, pin } of grounds) links.push({ id, ground: true, from: pin, to: reference });
  const size = pins.size + Number(grounds.length > 0);
  const { net, netCount, postorder } = analyzeWires(size, reference, links);
  /** 导线连接到的所有端子共享一个电气节点。 */
  function netNode(partId: string, pinId: string): number { return net[contact({ partId, pinId })]!; }
  const references = referenceNodes(branches, mode, netCount, netNode, damage, [0, ...anchors.map((pin) => net[pin]!)]);
  const observable = branches.filter(({ part, port }) => !damage.has(part.id)
    && references[netNode(part.id, port.positive)] === references[netNode(part.id, port.negative)]);
  const liveIds = new Set(observable.map(({ part }) => part.id));
  const measured = postorder.filter(({ bridge }) => bridge && !bridge.ground).length;
  return {
    branches: observable, elements: elements.filter(({ part }) => liveIds.has(part.id)), size, contact, postorder,
    ambiguous: circuit.wires.length - measured,
    /** 各隔离网络只选择一个局部零点，不建立额外电流路径。 */
    node(partId: string, pinId: string) {
      const index = netNode(partId, pinId);
      return references[index] === index ? '0' : String(index);
    },
  };
}

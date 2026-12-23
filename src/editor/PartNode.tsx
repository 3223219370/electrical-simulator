import { memo, useLayoutEffect } from 'react';
import { useUpdateNodeInternals, type Node, type NodeProps } from '@xyflow/react';
import type { PartInstance } from '../circuit/document';
import { getPart } from '../parts/registry';
import { useSimulationView } from '../simulation/view';
import { formatReading } from './measurements/units';
import { GLYPH_SIZE, PartTerminals } from './canvas/PartTerminals';
import { useEditor } from './store';

/** 节点数据只是文档元件的视图，不保存第二份可写状态。 */
export type PartNodeModel = Node<{
  /** 电路实例。 */
  part: PartInstance;
  /** 已应用于符号和锚点的顺时针角度。 */
  rotation: number;
  /** 实际有两条及以上导线连接的端子。 */
  sharedPins?: ReadonlySet<string>;
}, 'part'>;

/** 各节点只订阅自己的采样值；旋转后通知 React Flow 重新测量端子。 */
export const PartNode = memo(function PartNode({ data, selected }: NodeProps<PartNodeModel>) {
  const { part, rotation, sharedPins } = data;
  const definition = getPart(part.type);
  const { Symbol, name, pins, parameters, groundPin, symbolHeight = GLYPH_SIZE.height } = definition;
  const update = useUpdateNodeInternals();
  useLayoutEffect(() => { update(part.id); }, [part.id, part.type, rotation, update]);
  const reading = useSimulationView((s) => s.status === 'ready' || s.status === 'paused' ? s.parts[part.id] : undefined);
  const running = useSimulationView((s) => s.status === 'ready');
  const burned = useEditor((s) => s.damage.has(part.id));
  const presentation = definition.present?.(part.parameters, burned ? undefined : reading);
  const measurement = presentation?.measurement;
  const damageLabel = definition.damageLabel ?? '已烧毁';
  const toggle = parameters.find((p) => p.toggleLabels);
  const closed = toggle ? part.parameters[toggle.id] === 1 : undefined;
  const parameter = parameters.find((p) => !p.toggleLabels);
  const choice = parameter?.choices?.find((entry) => entry.value === part.parameters[parameter.id]);
  const fixedValue = choice?.label ?? (parameter ? '设定 ' + formatReading(part.parameters[parameter.id]!, parameter.unit) : '待测量');
  const label = toggle?.toggleLabels?.[closed ? 1 : 0];
  const firstSide = pins[0]?.side;
  const upright = (firstSide === 'top' || firstSide === 'bottom') !== (rotation % 180 !== 0);
  let title = name;
  if (burned) title = `${part.id} · ${damageLabel}`;
  else if (reading) title = `${part.id} · ${definition.ports?.[0]?.label ?? '主端口'} · 电压 ${formatReading(reading.voltage, 'V')} · 电流 ${formatReading(reading.current, 'A')} · 功率 ${formatReading(reading.power, 'W')}`;
  if (presentation?.state) title += ` · ${presentation.state}`;
  // 地电位由参考节点定义；处于理想导线环时，只有分流读数是不确定的。
  const voltage = reading?.voltage ?? (groundPin !== undefined ? 0 : undefined);
  return <div className={`circuit-part${selected ? ' is-selected' : ''}${upright ? ' is-upright' : ''}${burned ? ' is-burned' : ''}`} title={title}>
    <PartTerminals pins={pins} rotation={rotation} glyphHeight={symbolHeight} sharedPins={sharedPins} />
    <div className="circuit-glyph" style={{ width: GLYPH_SIZE.width, height: symbolHeight, transform: `translate(-50%, -50%) rotate(${rotation}deg)` }}>
      <Symbol {...presentation?.symbol} brightness={burned ? 0 : (presentation?.symbol?.brightness ?? reading?.brightness)}
        closed={burned ? false : closed} running={running && !burned} />
    </div>
    <div className="circuit-label"><strong>{part.id}</strong><span>{name}</span></div>
    <div className="circuit-reading">
      {burned && <span className="circuit-damage-label">{damageLabel}</span>}
      {!burned && measurement && <><span>{formatReading(measurement.value, measurement.unit)}</span><span>{presentation?.state ?? measurement.label}</span></>}
      {!burned && !measurement && (voltage !== undefined ? <><span>{formatReading(voltage, 'V')}</span><span>{presentation?.state ?? (reading ? formatReading(reading.current, 'A') : '—')}</span></>
        : <span>{presentation?.state ?? label ?? fixedValue}</span>)}
    </div>
    {toggle && !burned && <button type="button" className="circuit-lever nodrag nopan"
      title={`${label} · 点击${toggle.toggleLabels![closed ? 0 : 1]}`}
      onClick={(event) => {
        event.stopPropagation();
        const { select, setParameter } = useEditor.getState();
        select(part.id);
        setParameter(part.id, toggle.id, closed ? 0 : 1);
      }} />}
  </div>;
});

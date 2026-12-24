import { Cable, RotateCcw, Trash } from 'lucide-react';
import { useEditor } from '../store';
import { useSimulationView } from '../../simulation/view';
import { getPart } from '../../parts/registry';
import { formatReading } from '../measurements/units';
import { getWireColor } from '../../circuit/document';
import type { Circuit, Terminal } from '../../circuit/document';

/** 把内部引脚名转换为原理图上的名称。 */
function pinName(circuit: Circuit, terminal: Terminal): string {
  const part = circuit.parts.find((item) => item.id === terminal.partId);
  const pin = part && getPart(part.type).pins.find((item) => item.id === terminal.pinId);
  return `${terminal.partId} · ${pin?.label ?? terminal.pinId}`;
}

/** 编辑导线外观与走线，读数仅展示求解可确定的电流。 */
export function WireInspector({ id }: { /** 当前选中的导线。 */ id: string }) {
  const circuit = useEditor((s) => s.project.circuit);
  const current = useSimulationView((s) => s.wires[id]);
  const remove = useEditor((s) => s.removeSelection);
  const color = useEditor((s) => getWireColor(s.project.wireColors, id));
  const setColor = useEditor((s) => s.setWireColor);
  const reset = useEditor((s) => s.resetWire);
  const wire = circuit.wires.find((w) => w.id === id);
  if (!wire) return null;
  const start = pinName(circuit, wire.from);
  const end = pinName(circuit, wire.to);
  return <section className="inspection-content">
    <div className="object-title part-title"><span className="object-key"><Cable size={17} />导线</span>
      <div className="object-actions">
        <button type="button" className="part-action" title="恢复默认颜色和自动走线" onClick={() => reset(id)}><RotateCcw size={16} />重置</button>
        <button type="button" className="part-action danger-action" title="删除导线" onClick={remove}><Trash size={16} />删除</button>
      </div></div>
    <p className="panel-caption">{start} ↔ {end}</p>
    <p className="small-note">拖动线段可调整走线。横段上下移，竖段左右移。</p>
    <div className="inspector-section"><h3>导线设置</h3>
      <label className="wire-color-field"><span>颜色</span>
        <input type="color" title="设置导线颜色" value={color} onChange={(event) => setColor(id, event.currentTarget.value)} />
      </label>
    </div>
    <div className="inspector-section"><h3>导线读数</h3><dl className="meter-grid">
      <div className="meter"><dt>电流（起点 → 终点）</dt><dd>{current === undefined ? '—' : formatReading(current, 'A')}</dd></div>
    </dl>
    {current !== undefined && Math.abs(current) > 1e-12 && <p className="small-note">电子方向：{current > 0 ? `${end} → ${start}` : `${start} → ${end}`}</p>}
    </div>
  </section>;
}

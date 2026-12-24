import { lazy, Suspense, useState } from 'react';
import { MousePointer2, RotateCcw, RotateCw, SlidersHorizontal, Trash, Volume2, VolumeX } from 'lucide-react';
import { bell } from '../parts/bell';
import { getPart } from '../parts/registry';
import { useEditor } from './store';
import { ParameterField } from './inspector/ParameterField';
import { Readings } from './inspector/Readings';
import { DamageNotice } from './inspector/DamageNotice';
import { WireInspector } from './inspector/WireInspector';
import type { PartInstance } from '../circuit/document';
import { MeterReadings } from './multimeter/MeterReadings';

const Scope = lazy(() => import('./measurements/Scope'));

/** 选中元件的身份、操作和读数；可编辑字段与符号都由元件定义决定。 */
function PartInspector({ part, transient }: {
  /** 当前选中的实例。 */ part: PartInstance;
  /** 当前是否求解时域波形。 */ transient: boolean;
}) {
  const definition = getPart(part.type);
  const rotate = useEditor((s) => s.rotateSelection);
  const remove = useEditor((s) => s.removeSelection);
  const resetPartParameters = useEditor((s) => s.resetPartParameters);
  const [resetCount, setResetCount] = useState(0);
  const damage = useEditor((s) => s.damage.get(part.id));
  const repairPart = useEditor((s) => s.repairPart);
  const muted = useEditor((s) => s.mutedBells.has(part.id));
  const toggleBellMuted = useEditor((s) => s.toggleBellMuted);
  const reference = definition.groundPin !== undefined;

  /** 除了还原已保存参数，也丢弃尚未提交的输入和单位偏好。 */
  function reset() {
    resetPartParameters(part.id);
    setResetCount((count) => count + 1);
  }

  return <div className="inspection-content">
    <div className="object-title part-title"><div className="object-key">{part.id}</div>
      <div className="object-actions">
        {part.type === bell.type && <button type="button" className="part-action" title={muted ? '已静音，点击开启电铃声音' : '声音已开启，点击静音'}
          onClick={() => toggleBellMuted(part.id)}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>}
        <button type="button" className="part-action" title="旋转 90°（R）" onClick={rotate}><RotateCw size={16} />旋转</button>
        {definition.parameters.length > 0 && <button type="button" className="part-action" title="恢复元件默认参数"
          onMouseDown={(event) => event.preventDefault()} onClick={reset}><RotateCcw size={16} />重置</button>}
        <button type="button" className="part-action danger-action" title="删除元件及相连导线" onClick={remove}><Trash size={16} />删除</button>
      </div></div>
    <p className="part-name">{definition.name}</p><p className="part-description">{definition.description}</p>
    {damage && <DamageNotice damage={damage} label={definition.damageLabel ?? '已烧毁'} onRepair={() => repairPart(part.id)} />}
    {definition.parameters.length > 0 && <section className="inspector-section"><h3>参数设置</h3>
      {definition.parameters.map((field) => <ParameterField key={`${resetCount}:${field.id}`}
        partId={part.id} field={field} value={part.parameters[field.id]!} />)}
    </section>}
    {!damage && <section className="inspector-section"><h3>实时读数</h3>
      {definition.instrument === 'multimeter' ? <MeterReadings part={part} /> : <Readings part={part} transient={transient} />}
      {transient && !reference && definition.instrument !== 'multimeter' && <p className="small-note">有效值和平均功率按当前仿真窗口统计。</p>}
    </section>}
    {!damage && transient && !reference && <Suspense fallback={<p className="small-note">正在加载波形视图…</p>}><Scope part={part} /></Suspense>}
  </div>;
}

/** 右侧检查器只订阅选中项，电子动画刷新不会让表单失去焦点。 */
export function Inspector() {
  const selected = useEditor((s) => s.project.circuit.parts.find((p) => p.id === s.selectedId));
  const selectedWire = useEditor((s) => s.selectedWireId);
  const transient = useEditor((s) => s.project.mode === 'transient');
  let content = <div className="inspector-empty"><MousePointer2 size={22} />
    <p>选择元件或导线</p><span>在这里查看参数和测量结果。</span></div>;
  if (selected) content = <PartInspector key={`${selected.id}:${selected.type}`} part={selected} transient={transient} />;
  else if (selectedWire) content = <WireInspector id={selectedWire} />;
  return <aside className="inspector side-panel">
    <div className="side-title inspector-heading"><SlidersHorizontal size={16} /><h2>属性与测量</h2></div>{content}
  </aside>;
}

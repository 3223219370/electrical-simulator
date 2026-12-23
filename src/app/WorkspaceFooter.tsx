import { CircuitBoard } from 'lucide-react';
import { useEditor } from '../editor/store';
import { useSimulationView } from '../simulation/view';
import { formatReading } from '../editor/measurements/units';

/** 在同一栏显示规模和仿真诊断；真实时间仅在时域模式下显示。 */
export function WorkspaceFooter() {
  const count = useEditor((s) => s.project.circuit.parts.length);
  const wires = useEditor((s) => s.project.circuit.wires.length);
  const transient = useEditor((s) => s.project.mode === 'transient');
  const status = useSimulationView((s) => s.status);
  const note = useSimulationView((s) => s.message);
  const time = useSimulationView((s) => transient ? s.time : 0);
  return <footer className="workspace-footer">
    <span className="inventory"><CircuitBoard size={14} />{count} 个元件<span className="dim">/</span>{wires} 根导线</span>
    <span className={status === 'error' ? 'footer-note error-note' : 'footer-note'} title={note}>
      {note || (count ? '从一个引脚拖到另一个引脚，即可接线' : '从左侧元件库添加第一个元件')}
    </span>
    <span className="footer-mode">{transient ? `时域 · t = ${formatReading(time, 's')}` : '直流工作点'}</span>
  </footer>;
}

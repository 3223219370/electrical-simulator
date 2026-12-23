import { Pause, Play } from 'lucide-react';
import { useId } from 'react';
import { simulationModes, type SimulationMode } from '../../circuit/document';
import { useSimulationView, type SimulationView } from '../../simulation/view';
import { useEditor } from '../store';

const modeLabels = {
  dc: { code: 'DC', label: '直流' }, transient: { code: 'AC', label: '交流 / 时域' },
} satisfies Record<SimulationMode, { /** 英文缩写。 */ code: string; /** 中文说明。 */ label: string }>;
const statusLabels = {
  idle: '待接线', computing: '计算中', ready: '实时仿真', paused: '已暂停', error: '仿真异常',
} satisfies Record<SimulationView['status'], string>;

/** 只订阅状态和诊断文本，逐帧变化的电压、电流和时间不触发工具栏重绘。 */
function LiveStatus() {
  const status = useSimulationView((state) => state.status);
  const message = useSimulationView((state) => state.message);
  return <span className="cl-live" data-status={status} title={message || statusLabels[status]}>
    <i />{statusLabels[status]}
  </span>;
}

/** 模式保存在项目中，运行开关独立于存档；按当前编辑器状态执行切换。 */
export function SimulationControls() {
  const mode = useEditor((state) => state.project.mode ?? 'dc');
  const running = useEditor((state) => state.running);
  const failed = useSimulationView((state) => state.status === 'error');
  const playbackAction = running ? '暂停' : '运行';
  const label = failed ? '重试' : playbackAction;
  const group = useId();
  return <div className="cl-sim-controls">
    <fieldset className="cl-modes">
      {simulationModes.map((value) => <label key={value} className="cl-mode">
        <input type="radio" name={group} checked={mode === value} onChange={() => useEditor.getState().setMode(value)} />
        <span><b>{modeLabels[value].code}</b>{modeLabels[value].label}</span>
      </label>)}
    </fieldset>
    <button type="button" className="cl-run" onClick={() => {
      if (failed) useEditor.getState().retry(); else useEditor.getState().setRunning(!running);
    }} title={label + '仿真'}>
      {running && !failed ? <Pause /> : <Play />}{label}
    </button>
    <LiveStatus />
  </div>;
}

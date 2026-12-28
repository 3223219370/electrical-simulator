import { ReactFlowProvider } from '@xyflow/react';
import { useCallback } from 'react';
import { CircuitCanvas } from '../editor/CircuitCanvas';
import { Inspector } from '../editor/Inspector';
import { Palette } from '../editor/Palette';
import { BellAudio } from '../editor/audio/BellAudio';
import { WorkbenchToolbar } from '../editor/toolbar/WorkbenchToolbar';
import { useEditor } from '../editor/store';
import type { DamageMap } from '../simulation/ratings';
import { useSimulation } from '../simulation/useSimulation';
import { useEditorShortcuts } from './useEditorShortcuts';
import { WorkspaceFooter } from './WorkspaceFooter';

/** 唯一的运行控制器；移动符号不会改变电气网络引用或重启求解。 */
function SimulationController() {
  const circuit = useEditor((s) => s.project.circuit);
  const mode = useEditor((s) => s.project.mode ?? 'dc');
  const running = useEditor((s) => s.running);
  const epoch = useEditor((s) => s.analysisEpoch);
  const damage = useEditor((s) => s.damage);
  /** 只让当前仍在运行的电气会话写入烧毁结果。 */
  const reportBurnout = useCallback((overloads: DamageMap) => {
    const current = useEditor.getState();
    // 编辑、暂停或修复先发生时，旧模型不能再向当前实验写入损坏。
    if (!current.running || current.project.circuit !== circuit || current.analysisEpoch !== epoch || current.damage !== damage) return;
    current.burnParts(overloads);
  }, [circuit, epoch, damage]);
  useSimulation({ circuit, mode, running, epoch, damage, reportBurnout });
  return null;
}

/** 画布、元件库和仪表检查器共享同一画布，NCV 可读取当前真实导线路径。 */
export function Workbench() {
  useEditorShortcuts();
  return <main className="workbench">
    <SimulationController />
    <BellAudio />
    <ReactFlowProvider>
      <div className="workspace-header"><WorkbenchToolbar /></div>
      <Palette /><CircuitCanvas /><Inspector />
    </ReactFlowProvider>
    <WorkspaceFooter />
  </main>;
}

import { ReactFlowProvider } from '@xyflow/react';
import { useCallback } from 'react';
import { CircuitCanvas } from '../editor/CircuitCanvas';
import { Inspector } from '../editor/Inspector';
import { Palette } from '../editor/Palette';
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

/** 工作台只编排各区域；仅将 React Flow 视口共享给画布和元件库。 */
export function Workbench() {
  useEditorShortcuts();
  return <main className="workbench">
    <SimulationController />
    <div className="workspace-header"><WorkbenchToolbar /></div>
    <ReactFlowProvider><Palette /><CircuitCanvas /></ReactFlowProvider>
    <Inspector />
    <WorkspaceFooter />
  </main>;
}

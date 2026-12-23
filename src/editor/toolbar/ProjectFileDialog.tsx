import { ChevronRight, Download, FileJson, FolderOpen, HardDrive, LoaderCircle } from 'lucide-react';
import { useRef, useState } from 'react';
import { exportProjectFile } from '../../projects/projectFile';
import { useEditor } from '../store';
import { ToolbarDialog } from './ToolbarDialog';
import { useProjectLoad } from './useProjectLoad';

/** 文件操作只在完成后关闭并回报结果。 */
interface ProjectFileDialogProps {
  /** 取消操作并保留当前画布。 */
  onDismiss: () => void;
  /** 成功后通知工作台。 */
  onFinish: (message: string) => void;
}

/** 已验证的候选文档会先显示来源和数量，确认前不覆盖画布或本机存档。 */
export function ProjectFileDialog({ onDismiss, onFinish }: ProjectFileDialogProps) {
  const input = useRef<HTMLInputElement>(null);
  const { state, readFile, readLocal, reset } = useProjectLoad();
  const [exportError, setExportError] = useState('');
  const busy = state.phase === 'reading';
  const error = state.phase === 'failed' ? state.message : exportError;

  /** 浏览器接手下载后才关闭窗口；失败时保留原位反馈。 */
  function download(): void {
    reset();
    try {
      exportProjectFile(useEditor.getState().project);
      onFinish('已请求下载项目 JSON');
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  return <ToolbarDialog title={state.phase === 'preview' ? '载入这个项目？' : '项目文件'}
    description={state.phase === 'preview' ? '确认后将替换当前画布，本机保存的草稿不会改变。'
      : '本机草稿保存在当前浏览器。导出 JSON 可在其他设备继续编辑。'} onDismiss={onDismiss}>
    {state.phase === 'preview' ? <>
      <div className="cl-file-preview">
        <FileJson /><div><strong>{state.source}</strong><p>{state.project.mode === 'transient' ? '瞬态' : '直流'}
          {' · '}{state.project.circuit.parts.length} 个元件 · {state.project.circuit.wires.length} 条导线</p></div>
      </div>
      <div className="cl-dialog-foot">
        <button className="cl-secondary" type="button" onClick={reset}>返回</button>
        <button className="cl-primary" type="button" onClick={() => {
          useEditor.getState().replace(state.project);
          onFinish(`已载入${state.source}`);
        }}>替换当前画布</button>
      </div>
    </> : <>
      <div className="cl-file-actions">
        <button type="button" disabled={busy} onClick={() => { setExportError(''); readLocal(); }}>
          <HardDrive /><span><strong>载入本机草稿</strong><small>恢复上次点击「保存」时的电路</small></span><ChevronRight />
        </button>
        <button type="button" disabled={busy} onClick={() => { setExportError(''); input.current?.click(); }}>
          <FolderOpen /><span><strong>导入 JSON</strong><small>选择设备上的 CircuitLab 项目文件</small></span><ChevronRight />
        </button>
        <button type="button" disabled={busy} onClick={download}>
          <Download /><span><strong>导出 JSON</strong><small>下载当前电路、元件参数及画布布局</small></span><ChevronRight />
        </button>
      </div>
      <input ref={input} type="file" hidden accept=".json,application/json" onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) readFile(file);
      }} />
      {state.phase === 'reading' && <p className="cl-reading"><LoaderCircle />正在读取 {state.source}…</p>}
      {error && <p className="cl-file-error">操作失败：{error}</p>}
    </>}
  </ToolbarDialog>;
}

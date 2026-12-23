import { CheckCircle2, ChevronDown, CircleAlert, FolderOpen, Save, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { saveProject } from '../projects/localProject';
import { useEditor } from './store';
import { ProjectFileDialog } from './toolbar/ProjectFileDialog';

/** 跨文件窗口展示的项目操作结果。 */
interface Notice {
  /** 成功自动收起，错误保留至手动关闭。 */
  kind: 'success' | 'error';
  /** 明确说明刚才完成或失败的操作。 */
  message: string;
}

/** 手动保存写入同一份本机草稿；便携文件操作在独立窗口完成。 */
export function ProjectActions() {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    if (notice?.kind !== 'success') return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  /** 点击时读取最新文档，无需订阅拖动位置或仿真采样。 */
  function save(): void {
    try {
      saveProject(useEditor.getState().project);
      setNotice({ kind: 'success', message: '当前电路已保存到本机' });
    } catch (error) {
      setNotice({ kind: 'error', message: `本机保存失败：${error instanceof Error ? error.message : String(error)}` });
    }
  }

  return <>
    <button type="button" className="cl-action" title="保存到本机" onClick={save}><Save /><span>保存</span></button>
    <button type="button" className="cl-action" title="载入或导出项目文件" onClick={() => {
      setNotice(null);
      setOpen(true);
    }}><FolderOpen /><span>文件</span><ChevronDown className="cl-chevron" /></button>
    {open && <ProjectFileDialog onDismiss={() => setOpen(false)} onFinish={(message) => {
      setOpen(false);
      setNotice({ kind: 'success', message });
    }} />}
    {notice && <div className="cl-toast" data-kind={notice.kind}>
      {notice.kind === 'error' ? <CircleAlert /> : <CheckCircle2 />}<span>{notice.message}</span>
      <button type="button" className="cl-icon-button" title="关闭提示" onClick={() => setNotice(null)}><X /></button>
    </div>}
  </>;
}

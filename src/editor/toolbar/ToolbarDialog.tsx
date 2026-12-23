import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** 操作窗口拥有原生模态焦点管理及统一的关闭入口。 */
interface ToolbarDialogProps {
  /** 窗口标题，同时为原生对话框命名。 */
  title: string;
  /** 解释当前操作的范围。 */
  description: string;
  /** 操作区或预览区。 */
  children: ReactNode;
  /** 关闭并卸载当前窗口。 */
  onDismiss: () => void;
  /** 默认居中；设置从右侧打开。 */
  variant?: 'drawer';
}

/** 原生 dialog 管理焦点、Escape 和背景隔离；关闭后归还触发按钮焦点。 */
export function ToolbarDialog({ title, description, children, onDismiss, variant }: ToolbarDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={ref} className={variant === 'drawer' ? 'cl-dialog cl-drawer' : 'cl-dialog'}
    onCancel={(event) => { event.preventDefault(); onDismiss(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}>
    <div className="cl-dialog-inner">
      <div className="cl-dialog-heading">
        <div><h2>{title}</h2><p>{description}</p></div>
        <button type="button" className="cl-icon-button" title="关闭" onClick={onDismiss}><X /></button>
      </div>
      {children}
    </div>
  </dialog>;
}

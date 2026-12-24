import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** 操作窗口拥有原生模态焦点管理及统一的关闭入口。 */
interface ToolbarDialogProps {
  /** 窗口标题，同时为原生对话框命名。 */
  title: string;
  /** 解释当前操作的范围。 */
  description: string;
  /** 正文；超出可用高度时独立滚动。 */
  children?: ReactNode;
  /** 固定在正文下方的提示和操作按钮。 */
  footer?: ReactNode;
  /** 关闭并卸载当前窗口。 */
  onDismiss: () => void;
  /** 默认居中；设置从右侧打开。 */
  variant?: 'drawer';
}

/** 统一弹窗的标题、滚动正文和页脚，并保留原生模态及关闭行为。 */
export function ToolbarDialog({ title, description, children, footer, onDismiss, variant }: ToolbarDialogProps) {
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
      {children != null && <div className="cl-dialog-body">{children}</div>}
      {footer != null && <div className="cl-dialog-foot">{footer}</div>}
    </div>
  </dialog>;
}

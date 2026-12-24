import { LayoutGrid, Redo2, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import { useEditor } from "../store";
import { ToolbarDialog } from "./ToolbarDialog";

/** 调用编辑器的布局、历史和清空动作；历史是否可用由编辑器决定。 */
export function CanvasActions() {
  const [confirmClear, setConfirmClear] = useState(false);
  const empty = useEditor((state) => state.project.circuit.parts.length === 0);
  const canUndo = useEditor((state) => state.canUndo);
  const canRedo = useEditor((state) => state.canRedo);
  return (
    <>
      <span className="cl-divider" />
      <div className="cl-canvas-actions">
        <div className="cl-history">
          <button
            type="button"
            className="cl-icon-button"
            title="撤销"
            disabled={!canUndo}
            onClick={() => useEditor.getState().undo()}
          >
            <Undo2 />
          </button>
          <button
            type="button"
            className="cl-icon-button"
            title="重做"
            disabled={!canRedo}
            onClick={() => useEditor.getState().redo()}
          >
            <Redo2 />
          </button>
        </div>
        <button
          type="button"
          className="cl-action cl-arrange"
          title="整理元件并恢复所有导线的自动布线（可撤销）"
          disabled={empty}
          onClick={() => useEditor.getState().arrange()}
        >
          <LayoutGrid />
          <span>整理</span>
        </button>
        <button
          type="button"
          className="cl-action cl-clear"
          title="清空画布"
          disabled={empty}
          onClick={() => setConfirmClear(true)}
        >
          <Trash2 />
          <span>清空</span>
        </button>
      </div>
      {confirmClear && (
        <ToolbarDialog
          title="清空当前画布？"
          description="当前元件和导线将被移除。本机保存的草稿不会改变。"
          onDismiss={() => setConfirmClear(false)}
          footer={
            <>
              <button
                type="button"
                className="cl-secondary"
                autoFocus
                onClick={() => setConfirmClear(false)}
              >
                取消
              </button>
              <button
                type="button"
                className="cl-danger"
                onClick={() => {
                  useEditor.getState().clear();
                  setConfirmClear(false);
                }}
              >
                清空画布
              </button>
            </>
          }
        />
      )}
    </>
  );
}

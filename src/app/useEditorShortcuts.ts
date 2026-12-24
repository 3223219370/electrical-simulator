import { useEffect } from 'react';
import { useEditor } from '../editor/store';
import { useSimulationView } from '../simulation/view';

/** 挂载时注册元件编辑和运行快捷键，卸载时解除；输入区及弹窗保留原生行为。 */
export function useEditorShortcuts() {
  useEffect(() => {
    /** 操作发生时才取最新状态，避免订阅文档或在每次编辑时重绑事件。 */
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey) return;
      if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),dialog,[role="dialog"]')) return;
      if (document.querySelector('dialog[open]')) return;
      const state = useEditor.getState();
      const key = event.key.toLowerCase();
      if (event.metaKey || event.ctrlKey) {
        let action: (() => void) | undefined;
        if (key === 'z') action = event.shiftKey ? state.redo : state.undo;
        else if (key === 'y') action = state.redo;
        else if (!event.shiftKey && key === 'v') action = state.pasteSelection;
        else if (!event.shiftKey && state.selectedId !== null) {
          if (key === 'c') action = state.copySelection;
          else if (key === 'x') action = state.cutSelection;
          else if (key === 'd') action = state.duplicateSelection;
        }
        if (action) {
          event.preventDefault();
          if (!event.repeat || key === 'z' || key === 'y') action();
        }
        return;
      }
      if (key === 'delete' || key === 'backspace') {
        if (state.selectedId || state.selectedWireId) {
          event.preventDefault();
          if (!event.repeat) state.removeSelection();
        }
      } else if (key === 'escape' && (state.selectedId || state.selectedWireId)) {
        event.preventDefault();
        state.select(null);
      } else if (key === 'r' && state.selectedId && !event.repeat) {
        event.preventDefault();
        state.rotateSelection();
      } else if (key === ' ' && !event.repeat && !(event.target instanceof Element && event.target.closest('button,a,summary'))) {
        event.preventDefault();
        if (useSimulationView.getState().status === 'error') state.retry();
        else state.setRunning(!state.running);
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);
}

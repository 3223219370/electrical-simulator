import { useEffect } from 'react';
import { useEditor } from '../editor/store';
import { useSimulationView } from '../simulation/view';

/** 注册撤销/重做、旋转、删除和暂停快捷键；表单输入及弹窗保留原生键盘行为。 */
export function useEditorShortcuts() {
  useEffect(() => {
    /** 操作发生时才取最新状态，避免订阅文档或在每次编辑时重绑事件。 */
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey) return;
      if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable="true"],dialog,[role="dialog"]')) return;
      if (document.querySelector('dialog[open]')) return;
      const state = useEditor.getState();
      const key = event.key.toLowerCase();
      if (event.metaKey || event.ctrlKey) {
        if (key === 'z') { event.preventDefault(); if (event.shiftKey) state.redo(); else state.undo(); }
        else if (key === 'y') { event.preventDefault(); state.redo(); }
        return;
      }
      if (key === 'delete' || key === 'backspace') {
        if (state.selectedId || state.selectedWireId) { event.preventDefault(); state.removeSelection(); }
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

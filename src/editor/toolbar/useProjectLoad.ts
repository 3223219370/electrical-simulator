import { useEffect, useRef, useState } from 'react';
import type { CircuitDocument } from '../../circuit/document';
import { loadProject } from '../../projects/localProject';
import { parseProjectText } from '../../projects/parseProject';

/** 载入流程只准备候选文档，不直接写编辑器或本机草稿。 */
type LoadState =
  | { /** 等待选择来源。 */ phase: 'idle' }
  | { /** 文件读取中。 */ phase: 'reading'; /** 文件名称。 */ source: string }
  | { /** 读取或校验失败。 */ phase: 'failed'; /** 可定位的原因。 */ message: string }
  | { /** 通过校验，等待用户确认替换。 */ phase: 'preview'; /** 文件名或草稿来源。 */ source: string;
      /** 已校验的候选项目。 */ project: CircuitDocument };

/** 管理本机与文件读取、预览和失败状态；切换来源或卸载时终止上一次文件读取。 */
export function useProjectLoad() {
  const [state, setState] = useState<LoadState>({ phase: 'idle' });
  const active = useRef<FileReader | null>(null);

  /** 先撤销回调的所有权，再中断读取，防止旧文件覆盖新的操作。 */
  function cancelRead(): void {
    const reader = active.current;
    active.current = null;
    reader?.abort();
  }
  useEffect(() => cancelRead, []);

  /** 各来源保留原始错误原因，不改变当前项目。 */
  function fail(error: unknown): void {
    setState({ phase: 'failed', message: error instanceof Error ? error.message : String(error) });
  }

  /** 浏览器草稿同样先校验，再交由用户确认。 */
  function readLocal(): void {
    cancelRead();
    try {
      setState({ phase: 'preview', source: '本机草稿', project: loadProject() });
    } catch (error) {
      fail(error);
    }
  }

  /** 异步读取选中的文件，忽略已取消或被替代的完成事件。 */
  function readFile(file: File): void {
    cancelRead();
    const reader = new FileReader();
    active.current = reader;
    setState({ phase: 'reading', source: file.name });
    reader.onload = () => {
      if (active.current !== reader) return;
      active.current = null;
      try {
        if (typeof reader.result !== 'string') throw new Error('无法读取文件文本');
        setState({ phase: 'preview', source: file.name, project: parseProjectText(reader.result) });
      } catch (error) {
        fail(error);
      }
    };
    reader.onerror = () => {
      if (active.current !== reader) return;
      active.current = null;
      fail(reader.error ?? new Error('无法访问所选文件'));
    };
    try {
      reader.readAsText(file);
    } catch (error) {
      active.current = null;
      fail(error);
    }
  }

  /** 放弃候选项目并回到来源选择。 */
  function reset(): void {
    cancelRead();
    setState({ phase: 'idle' });
  }
  return { state, readLocal, readFile, reset };
}

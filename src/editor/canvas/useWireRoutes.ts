import { useEffect, useRef, useState } from 'react';
import type { RoutingReply, RoutingScene } from './routeScene';

/** 把回包与其原始场景绑定，用于拒绝过期结果及延后自动适配。 */
interface Finished extends RoutingReply {
  /** 产生这一批折线的输入。 */
  scene: RoutingScene;
}

/** 订阅几何变化；拖动中最多保留一份待算坐标，旧回包不会覆盖新请求。卸载即释放线程。 */
export function useWireRoutes(scene: RoutingScene) {
  const [finished, setFinished] = useState<Finished>();
  const [failure, setFailure] = useState<{ /** 出错时等待的最新场景。 */ scene: RoutingScene; /** 用户可见原因。 */ message: string }>();
  const schedule = useRef<(next: RoutingScene) => void>(null);
  useEffect(() => {
    let worker: Worker | undefined, busy: RoutingScene | undefined, pending: RoutingScene | undefined;
    let timeout: number | undefined;
    /** 取消旧回调并释放排队场景，卸载和故障均走此入口。 */
    function dispose() {
      window.clearTimeout(timeout);
      if (worker) {
        worker.onmessage = null;
        worker.onerror = null;
        worker.onmessageerror = null;
        worker.terminate();
      }
      worker = undefined; busy = undefined; pending = undefined;
    }
    /** 不循环重试；下一次几何编辑可建立新线程。 */
    function fail(message: string) {
      const failed = pending ?? busy;
      dispose();
      setFinished(undefined);
      if (failed) setFailure({ scene: failed, message: '布线不可用：' + message });
    }
    /** 若已有较新的请求，跳过旧结果，并在同一工作线程继续处理最新坐标。 */
    function accept({ data }: MessageEvent<RoutingReply>) {
      window.clearTimeout(timeout);
      const source = busy;
      busy = undefined;
      if (pending) {
        const latest = pending;
        pending = undefined;
        submit(latest);
      } else if (source) setFinished({ ...data, scene: source });
    }
    /** 延迟到首根导线才创建线程，挂上回包和失败处理。 */
    function startWorker() {
      const instance = new Worker(new URL('./routing.worker.ts', import.meta.url), { type: 'module' });
      instance.onmessage = accept;
      instance.onerror = (event) => fail(event.message);
      instance.onmessageerror = () => fail('无法读取自动布线结果');
      return instance;
    }
    /** 没有导线时无需加载 WASM；运行中只保留最后一份拖动位置。 */
    function submit(next: RoutingScene) {
      if (busy) { pending = next; return; }
      setFailure(undefined);
      if (!next.wires.length) { setFinished({ scene: next, drawings: new Map(), message: '' }); return; }
      try {
        busy = next;
        worker ??= startWorker();
        timeout = window.setTimeout(() => fail('处理超时，请移开重叠的元件或简化接线后重试'), 15_000);
        worker.postMessage(next);
      } catch (cause) { fail(cause instanceof Error ? cause.message : String(cause)); }
    }
    schedule.current = submit;
    return () => { schedule.current = null; dispose(); };
  }, []);
  useEffect(() => { schedule.current?.(scene); }, [scene]);
  return { finished, error: failure?.scene === scene ? failure.message : '' };
}

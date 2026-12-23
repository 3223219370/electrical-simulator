import type { SolveJob, SolveResponse, Timeline } from './protocol';

/** 单一在途作业。空闲时跨时间块和电路复用线程，取消计算时直接终止 WASM。 */
export class WorkerClient {
  /** 活跃引擎；只在第一次求解时创建。 */
  private worker?: Worker;
  /** 在途作业的唯一超时计时器。 */
  private timer?: number;

  /** 判断是否已有作业，限制预计算最多只领先一块。 */
  get busy() { return this.timer !== undefined; }

  /** 统一解除回复和错误订阅。 */
  private detach() {
    window.clearTimeout(this.timer);
    this.timer = undefined;
    if (this.worker) this.worker.onmessage = this.worker.onerror = this.worker.onmessageerror = null;
  }

  /** 暂停、替换电路时阻止迟到结果写回；空闲引擎可继续复用。 */
  cancel() { if (this.busy) this.dispose(); }

  /** 超时、错误、卸载时释放整个线程及其虚拟文件系统。 */
  dispose() {
    this.detach();
    this.worker?.terminate();
    this.worker = undefined;
  }

  /** 一个作业仅能完成一次；失效的事件即使已经在队列中也不再交付。 */
  solve(job: SolveJob, receive: (timeline: Timeline) => void, reject: (message: string) => void) {
    if (this.busy) throw new Error('仿真线程仍在计算前一项任务');
    try {
      const worker = this.worker ??= new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
      const fail = (message: string) => {
        if (this.worker !== worker || !this.busy) return;
        this.dispose();
        reject(message);
      };
      this.timer = window.setTimeout(() => fail('仿真超时，请检查电源约束、接线及参数数量级'), 30_000);
      worker.onerror = (event) => fail(event.message || '无法启动仿真引擎');
      worker.onmessageerror = () => fail('无法解码仿真结果');
      worker.onmessage = ({ data }: MessageEvent<SolveResponse>) => {
        if (this.worker !== worker || !this.busy) return;
        if ('error' in data) return fail(data.error);
        this.detach();
        receive(data.timeline);
      };
      worker.postMessage(job);
    } catch (error) {
      this.dispose();
      reject(error instanceof Error ? error.message : String(error));
    }
  }
}

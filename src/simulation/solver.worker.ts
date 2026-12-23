import { Simulation } from 'eecircuit-engine';
import type { SolveJob, SolveResponse } from './protocol';
import { buildTimeline } from './timeline';

const engine = new Simulation();
let runId = 0;
const diagnosticDeadlineMs = 20_000;
const failurePattern = /error|fatal|timestep too small|simulation.*aborted|doanalyses:|no such vector/i;

/** 首次 out.raw 读取失败可能让 runSim 一直等待；在主线程硬超时前回报引擎已收集的诊断。 */
async function runWithDeadline(netlist: string) {
  let timer: number | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = self.setTimeout(() => {
      const lines = engine.getError();
      const detail = lines.find((line) => failurePattern.test(line)) ?? lines.filter((line) => line.trim()).slice(-3).join('\n');
      reject(new Error(detail ? `ngspice 未按时返回结果：${detail}` : 'ngspice 未按时返回结果，也未提供诊断信息'));
    }, diagnosticDeadlineMs);
  });
  try {
    engine.setNetList(netlist);
    // runSim 内部负责 start()，同一截止时间覆盖初始化及 out.raw 的等待。
    return await Promise.race([engine.runSim(), deadline]);
  } finally {
    self.clearTimeout(timer);
  }
}

/** 同一工作线程复用一个 WASM 实例；每次只运行一个有限的 .op / .tran 作业。 */
self.onmessage = async ({ data }: MessageEvent<SolveJob>) => {
  try {
    const title = `circuitlab run ${++runId}`;
    const result = await runWithDeadline(data.netlist.replace(/^.*?\n/, `${title}\n`));
    const failure = engine.getError().find((line) => failurePattern.test(line));
    if (failure) throw new Error(failure);
    // 引擎复用虚拟文件系统，不能把失败后遗留的旧 out.raw 当成本次结果。
    if (result.header.match(/^Title:\s*(.+)$/im)?.[1]?.trim().toLowerCase() !== title) throw new Error('引擎没有生成本轮的结果文件');
    const timeline = buildTimeline(result, data);
    const buffers = [timeline.times.buffer];
    for (const trace of timeline.traces) {
      buffers.push(trace.voltage.buffer, trace.current.buffer);
      if (trace.thermalLoad) buffers.push(trace.thermalLoad.buffer);
    }
    self.postMessage({ timeline } satisfies SolveResponse, { transfer: buffers });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) } satisfies SolveResponse);
  }
};

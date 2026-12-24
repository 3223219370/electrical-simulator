import type { Program } from './compile';
import type { Timeline } from './protocol';
import { findOverloads, type DamageMap } from './ratings';
import { readFrame } from './readFrame';
import { useSimulationView, type PartReading } from './view';
import type { WorkerClient } from './workerClient';

/** 切换拓扑或开始新块时，仅可从已求出的样本提取物理初态。 */
export interface Checkpoint {
  /** 仿真时间（秒），与墙钟速度无关。 */
  time: number;
  /** 储能、未限幅的热负荷及其端口方向来自同一帧。 */
  parts: Record<string, PartReading>;
}

/** 绝对起点与对应的有界原始波形。 */
interface Block {
  /** 仿真绝对时间偏移。 */
  start: number;
  /** 从该起点求出的窗口。 */
  timeline: Timeline;
}

const wallMs = 4000;
const frameMs = 1000 / 30;

/** 已经确定全部支路两端均为参考地且没有独立电流未知量时，零解是精确解。 */
function groundedSolution(program: Program): Timeline {
  const { signals, fieldNodes, duration } = program.job(0, {});
  const fields = fieldNodes && Object.fromEntries(Object.keys(fieldNodes).map((id) => [id, 0]));
  return { times: Float64Array.of(0), fields, traces: signals.map(({ thermalGlow, meterAnalysis }) => ({
    meterWindow: duration && meterAnalysis ? { mean: 0, ac: 0 } : undefined,
    voltage: Float64Array.of(0), current: Float64Array.of(0), thermalLoad: thermalGlow ? Float64Array.of(0) : undefined,
  })) };
}

/** 单一电气版本的显示时钟：最多保留当前块和下一块，不保存无限历史。 */
export class Playback {
  /** 当前播放的 ngspice 数据块。 */
  private block?: Block;
  /** 由当前块真实末点续算的预读块。 */
  private next?: Block;
  /** 屏幕最后发布的样本，而非后台计算进度。 */
  private index = 0;
  /** 运行时唯一的动画请求。 */
  private animation?: number;
  /** 延迟启动，连续编辑只为最后的版本创建引擎任务。 */
  private debounce?: number;
  /** 用当前块的仿真时标换算显示墙钟，不跨暂停累计。 */
  private origin = 0;
  /** 限制整个画布的读数刷新频率。 */
  private painted = 0;
  /** 终止/暂停后不再接收回调。 */
  private active = false;
  /** 参考网络、观测支路等只读编译结果。 */
  private readonly program: Program;
  /** 工作台共享的一套引擎和取消机制。 */
  private readonly engine: WorkerClient;
  /** 冷启动或开关切换的初始状态。 */
  private seed: Checkpoint;
  /** 随状态展示的不唯一测量说明。 */
  private readonly note: string;
  /** 已完成工作点或窗口的安全反馈；调用后由上层换用新电气模型。 */
  private readonly reportBurnout: (damage: DamageMap) => void;

  /** 构造时不创建计时器、线程或执行渲染。 */
  constructor(program: Program, engine: WorkerClient, seed: Checkpoint, reportBurnout: (damage: DamageMap) => void) {
    this.program = program;
    this.engine = engine;
    this.seed = seed;
    this.reportBurnout = reportBurnout;
    this.note = program.net.ambiguous ? `${program.net.ambiguous} 条理想导线在回路中，线流不唯一` : '';
  }

  /** 获取当前可见时刻的储能；切换开关不能偷用尚未播放的尾帧。 */
  checkpoint(): Checkpoint {
    return this.block ? readFrame(this.program, this.block.timeline, this.index, this.block.start) : this.seed;
  }

  /** 取消计时与在途作业；保留已显示的帧以及已完成的有界波形。 */
  stop() {
    this.active = false;
    if (this.animation !== undefined) cancelAnimationFrame(this.animation);
    window.clearTimeout(this.debounce);
    this.animation = this.debounce = undefined;
    this.engine.cancel();
  }

  /** 暂停后从原显示样本重新锚定时钟；没有样本时才需要重新发出首个请求。 */
  setRunning(running: boolean) {
    this.stop();
    if (!running) {
      useSimulationView.setState({ status: 'paused' });
      return;
    }
    this.active = true;
    if (this.block) return this.show(this.block, this.index);
    useSimulationView.setState({ status: 'computing', message: '' });
    this.debounce = window.setTimeout(() => this.request(this.seed, true), 40);
  }

  /** 同步编译错误、引擎错误、部分输出一律使本轮读数失效。 */
  private fail = (message: string) => {
    if (!this.active) return;
    this.stop();
    this.block = this.next = undefined;
    this.seed = { time: 0, parts: {} };
    useSimulationView.setState({ status: 'error', message, time: 0, parts: {}, wires: {}, fields: undefined });
  };

  /** 从明确的样本时间求下一块；可直接显示，也可作为唯一的预读块。 */
  private request(seed: Checkpoint, first: boolean) {
    try {
      if (this.program.noVectors) return this.show({ start: seed.time, timeline: groundedSolution(this.program) }, 0);
      this.engine.solve(this.program.job(seed.time, seed.parts), (timeline) => {
        if (!this.active) return;
        const block = { start: seed.time, timeline };
        if (first || this.animation === undefined) this.show(block, 0);
        else this.next = block;
      }, this.fail);
    } catch (error) {
      this.fail(error instanceof Error ? error.message : String(error));
    }
  }

  /** 预取块不能烧毁元件；真正播放到窗口末尾后才判断并中止旧模型。 */
  private publish(index: number): boolean {
    const { start, timeline } = this.block!;
    this.index = index;
    const frame = readFrame(this.program, timeline, index, start);
    if (this.program.ratings.length && index === timeline.times.length - 1) {
      const damage = findOverloads(this.program.ratings, frame.parts);
      if (damage.size) {
        this.stop();
        this.reportBurnout(damage);
        return false;
      }
    }
    useSimulationView.setState({ ...frame, status: 'ready', message: this.note });
    return true;
  }

  /** 开始或恢复一个窗口；直流与精确零解不安装动画计时器。 */
  private show(block: Block, index: number) {
    this.block = block;
    if (!this.publish(index)) return;
    if (block.timeline.times.length === 1) return;
    this.painted = performance.now();
    this.origin = this.painted - block.timeline.times[index]! / this.program.duration * wallMs;
    this.animation = requestAnimationFrame(this.tick);
  }

  /** 只播放真实采样点；下一块未算完时保持末帧，不伪造或回绕时间。 */
  private tick = (now: number) => {
    if (!this.active || !this.block) return;
    this.animation = undefined;
    const { times } = this.block.timeline;
    const local = (now - this.origin) / wallMs * this.program.duration;
    if (now - this.painted >= frameMs || local >= times[times.length - 1]!) {
      let index = this.index;
      while (index + 1 < times.length && times[index + 1]! <= local) index++;
      if (index !== this.index && !this.publish(index)) return;
      this.painted = now;
    }
    const atEnd = this.index === times.length - 1;
    if (atEnd && this.next) {
      const next = this.next;
      this.next = undefined;
      return this.show(next, 0);
    }
    if (!atEnd) this.animation = requestAnimationFrame(this.tick);
    if (!this.engine.busy && !this.next && local >= this.program.duration * 0.75) {
      this.request(readFrame(this.program, this.block.timeline, times.length - 1, this.block.start), false);
    }
  };
}

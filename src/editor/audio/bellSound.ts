/** 合成一次短促的金属敲击；循环播放形成电铃声，不需要下载音频资源。 */
function createBellBuffer(context: AudioContext): AudioBuffer {
  const duration = 0.125;
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < samples.length; index += 1) {
    const time = index / context.sampleRate;
    const attack = Math.min(time / 0.002, 1);
    const release = Math.min((duration - time) / 0.006, 1);
    const phase = 2 * Math.PI * time;
    // 非整数倍泛音模拟金属铃体；包络在循环两端归零，避免拼接爆音。
    const tone = Math.sin(1650 * phase) + 0.55 * Math.sin(2477 * phase) + 0.25 * Math.sin(3811 * phase);
    samples[index] = 0.18 * attack * release * Math.exp(-25 * time) * tone;
  }
  return buffer;
}

/** 一个完整周期数的正弦测试音，循环边界没有幅值跳变。 */
function createMeterBuffer(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, Math.round(context.sampleRate / 10), context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = .07 * Math.sin(2 * Math.PI * 180 * i / samples.length);
  return buffer;
}

/** 工作台共享一个有界音频通道；任一未静音的电铃动作时播放，避免多铃叠加过响。 */
export class BellSound {
  /** 首次用户交互时才申请浏览器音频资源。 */
  private context?: AudioContext;
  /** 在同一音频上下文内复用的短音频。 */
  private buffer?: AudioBuffer;
  /** 当前唯一的循环音源，停声时停止并断开。 */
  private source?: AudioBufferSourceNode;
  /** 最新播放意图；恢复音频的异步回调不能沿用旧状态。 */
  private ringing = false;
  /** 卸载后禁止恢复声音或更新提示。 */
  private disposed = false;
  /** 一次只允许一个音频恢复请求。 */
  private resuming = false;
  /** 将自动播放限制或音频异常交回界面。 */
  private readonly report: (message: string) => void;

  /** 构造仅保存反馈入口，不创建音频或发声。 */
  constructor(report: (message: string) => void, private readonly voice: '电铃' | '蜂鸣' = '电铃') {
    this.report = report;
  }

  /** 接收当前仿真与静音设置共同决定的播放意图。 */
  setRinging(ringing: boolean): void {
    this.ringing = ringing;
    this.sync();
  }

  /** 在真实点击或按键中启用音频；失败后仅在下次用户交互时重试。 */
  enable = async (): Promise<void> => {
    if (this.disposed || this.resuming || this.context?.state === 'running') return;
    this.resuming = true;
    try {
      this.context ??= new AudioContext();
      this.buffer ??= this.voice === '电铃' ? createBellBuffer(this.context) : createMeterBuffer(this.context);
      this.context.addEventListener('statechange', this.sync);
      await this.context.resume();
      this.sync();
    } catch (error) {
      if (!this.disposed) this.report(`${this.voice}声音无法启用：${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.resuming = false;
    }
  };

  /** 同时响应浏览器音频状态与最新播放意图，暂停期间不会残留音源。 */
  private sync = (): void => {
    if (this.disposed) return;
    if (!this.ringing || this.context?.state !== 'running' || !this.buffer) {
      this.stop();
      this.report(this.ringing ? `点击页面以启用${this.voice}声音。` : '');
      return;
    }
    if (!this.source) {
      const source = this.context.createBufferSource();
      source.buffer = this.buffer;
      source.loop = true;
      source.connect(this.context.destination);
      source.start();
      this.source = source;
    }
    this.report('');
  };

  /** 统一停止并释放音源，下一次振铃创建新的可启动节点。 */
  private stop(): void {
    this.source?.stop();
    this.source?.disconnect();
    this.source = undefined;
  }

  /** 卸载时立即停声，并关闭上下文；迟到的 resume 结果由 disposed 屏蔽。 */
  dispose(): void {
    this.disposed = true;
    this.stop();
    this.context?.removeEventListener('statechange', this.sync);
    if (this.context && this.context.state !== 'closed') {
      void this.context.close().catch((error: unknown) => console.error('释放电铃音频资源失败', error));
    }
    this.context = undefined;
    this.buffer = undefined;
  }
}

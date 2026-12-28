import { useLayoutEffect, useRef, useState } from 'react';
import type { Circuit, SimulationMode } from '../circuit/document';
import { prepare } from './compile';
import { Playback, type Checkpoint } from './playback';
import type { DamageMap } from './ratings';
import { useSimulationView } from './view';
import { WorkerClient } from './workerClient';
import { WiringError } from './wiringError';

/** 分析会话所绑定的文档版本和实验代次。 */
interface Binding {
  /** 仅电气数据，不含元件位置、选中状态等。 */
  circuit: Circuit;
  /** 分析方式。 */
  mode: SimulationMode;
  /** 布局和运行中的开关、烧毁、修复不进入新代次。 */
  epoch: number;
  /** 这轮模型里已经断开的器件。 */
  damage: DamageMap;
  /** 空画布或拓扑不合法时尚未建立播放。 */
  session?: Playback;
}

/** 工作台传给求解层的当前实验状态和烧毁反馈入口。 */
interface SimulationInput {
  /** 与布局无关的电路。 */
  circuit: Circuit;
  /** 正在使用的分析方式。 */
  mode: SimulationMode;
  /** 用户当前的运行意图。 */
  running: boolean;
  /** 变化时不复用上一次的储能。 */
  epoch: number;
  /** 令烧毁器件保持开路，直到修复。 */
  damage: DamageMap;
  /** 将实际已完成窗口中的烧毁交回实验状态所有者。 */
  reportBurnout: (damage: DamageMap) => void;
}

/** 保留未损坏器件的储能；烧毁或修复的器件不延用故障前的读数。 */
function presolveCheckpoint(previous: Binding | null, mode: SimulationMode, epoch: number, damage: DamageMap): Checkpoint {
  if (mode !== 'transient' || previous?.epoch !== epoch || previous.mode !== mode || !previous.session) {
    return { time: 0, parts: {} };
  }
  const checkpoint = previous.session.checkpoint();
  if (previous.damage === damage) return checkpoint;
  const parts = { ...checkpoint.parts };
  for (const id of previous.damage.keys()) delete parts[id];
  for (const id of damage.keys()) delete parts[id];
  return { time: checkpoint.time, parts };
}

/** 绑定唯一播放会话；保持运行意图和物理储能分离，组件卸载时回收所有资源。 */
export function useSimulation({ circuit, mode, running, epoch, damage, reportBurnout }: SimulationInput): void {
  const binding = useRef<Binding | null>(null);
  const [engine] = useState(() => new WorkerClient());
  useLayoutEffect(() => () => {
    binding.current?.session?.stop();
    binding.current = null;
    engine.dispose();
    useSimulationView.setState({ status: 'idle', message: '', wiringTargets: undefined, time: 0, parts: {}, wires: {}, fields: undefined });
  }, [engine]);

  useLayoutEffect(() => {
    const previous = binding.current;
    if (previous?.epoch === epoch && previous.circuit === circuit && previous.mode === mode && previous.damage === damage) {
      previous.session?.setRunning(running);
      return;
    }
    previous?.session?.stop();
    const seed = presolveCheckpoint(previous, mode, epoch, damage);
    const entry: Binding = { circuit, mode, epoch, damage };
    binding.current = entry;
    const preserveView = previous?.epoch === epoch && previous.mode === mode && circuit.wires.length > 0;
    // 同一实验的带电操作保留最后一帧；新实验、普通电气编辑和空画布仍立即清空。
    if (!preserveView || !previous?.session) {
      useSimulationView.setState({ status: 'idle', message: '', wiringTargets: undefined, time: seed.time, parts: {}, wires: {}, fields: undefined });
    }
    if (!circuit.wires.length) return;
    try {
      entry.session = new Playback(prepare(circuit, mode, damage), engine, seed, reportBurnout);
      entry.session.setRunning(running);
    } catch (error) {
      useSimulationView.setState({ status: 'error', message: error instanceof Error ? error.message : String(error),
        wiringTargets: error instanceof WiringError ? error.targets : undefined, time: 0, parts: {}, wires: {}, fields: undefined });
    }
  }, [circuit, mode, running, epoch, damage, reportBurnout, engine]);
}

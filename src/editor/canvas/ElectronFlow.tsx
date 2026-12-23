import { createContext, useCallback, useEffect, useRef, type ReactNode } from 'react';
import { useSimulationView, type SimulationView } from '../../simulation/view';
import { useEditor } from '../store';

/** 速度以 from → to 为正；暂停时保留速度方向，但传入零时间增量。 */
type PaintElectrons = (speed: number, seconds: number) => void;
/** 登记一根导线的绘图回调，返回该次登记的清理函数。 */
type RegisterWire = (id: string, paint: PaintElectrons) => () => void;
export const ElectronMotion = createContext<RegisterWire | null>(null);

const visibleCurrent = 1e-6;
const maxArrowSpeed = 180;
const referenceCurrent = 1;

/** 电流流入方向与电子相反；无读数或不可见的漏电不显示为持续流动。 */
function electronSpeed(view: SimulationView, id: string): number {
  if (view.status !== 'ready' && view.status !== 'paused') return 0;
  const current = view.wires[id];
  if (current === undefined || !Number.isFinite(current) || Math.abs(current) < visibleCurrent) return 0;
  // 同一负载升压会增大电流。平滑接近上限，避免常用电压下的流速被截成相同值。
  const relativeCurrent = Math.sqrt(Math.abs(current) / referenceCurrent);
  return -Math.sign(current) * maxArrowSpeed * relativeCurrent / (1 + relativeCurrent);
}

/** 全画布共用一个动画时钟；仅有可见流动时连续绘制，暂停、零流和后台页面都能休眠。 */
export function ElectronFlow({ children }: { /** 包含导线的 React Flow 子树。 */ children: ReactNode }) {
  const wires = useRef(new Map<string, PaintElectrons>());
  const wake = useRef<(() => void) | null>(null);
  const register = useCallback<RegisterWire>((id, paint) => {
    wires.current.set(id, paint);
    wake.current?.();
    return () => { if (wires.current.get(id) === paint) wires.current.delete(id); };
  }, []);

  useEffect(() => {
    let frame = 0, last: number | undefined;
    /** 在同一仿真帧中读取所有导线的有符号速度，箭头位置不写入 React 状态。 */
    function tick(now: number) {
      frame = 0;
      const view = useSimulationView.getState();
      const playing = useEditor.getState().running && view.status === 'ready' && !document.hidden;
      const seconds = playing && last !== undefined ? Math.min(now - last, 80) / 1000 : 0;
      let moving = false;
      for (const [id, paint] of wires.current) {
        const speed = electronSpeed(view, id);
        paint(speed, seconds);
        if (playing && speed !== 0) moving = true;
      }
      last = moving ? now : undefined;
      if (moving) frame = requestAnimationFrame(tick);
    }
    /** 多条导线、多个求解通知共享下一次刷新。 */
    function requestTick() {
      if (!frame) frame = requestAnimationFrame(tick);
    }
    /** 恢复时不补走暂停或后台经过的时间。 */
    function resetClock() {
      last = undefined;
      requestTick();
    }
    wake.current = requestTick;
    const stopView = useSimulationView.subscribe(requestTick);
    const stopEditor = useEditor.subscribe((next, prev) => { if (next.running !== prev.running) resetClock(); });
    document.addEventListener('visibilitychange', resetClock);
    requestTick();
    return () => {
      cancelAnimationFrame(frame); stopEditor(); stopView(); wake.current = null;
      document.removeEventListener('visibilitychange', resetClock);
    };
  }, []);
  return <ElectronMotion.Provider value={register}>{children}</ElectronMotion.Provider>;
}

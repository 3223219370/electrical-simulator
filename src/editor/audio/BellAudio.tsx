import { VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { bell } from '../../parts/bell';
import { useSimulationView } from '../../simulation/view';
import { useEditor } from '../store';
import { BellSound } from './bellSound';

/** 将振铃意图同步到音频，返回播放提示；工作台卸载时清理音源和交互监听。 */
function useBellSound(ringing: boolean): string {
  const player = useRef<BellSound | null>(null);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const sound = new BellSound(setMessage);
    player.current = sound;
    /** 异步失败已由音频模块转换为界面提示。 */
    function enableSound(): void { void sound.enable(); }
    // pointerup 同时覆盖触摸与鼠标的激活手势，键盘操作也能解锁音频。
    document.addEventListener('pointerup', enableSound, true);
    document.addEventListener('keydown', enableSound, true);
    return () => {
      document.removeEventListener('pointerup', enableSound, true);
      document.removeEventListener('keydown', enableSound, true);
      sound.dispose();
      player.current = null;
    };
  }, []);
  useEffect(() => { player.current?.setRinging(ringing); }, [ringing]);
  return message;
}

/** 声音独立于选中项和画布可见性，只订阅是否需要振铃，不随每帧读数重绘。 */
export function BellAudio() {
  const parts = useEditor((state) => state.project.circuit.parts);
  const running = useEditor((state) => state.running);
  const damage = useEditor((state) => state.damage);
  const mutedBells = useEditor((state) => state.mutedBells);
  const bells = parts.filter((part) => part.type === bell.type && !mutedBells.has(part.id) && !damage.has(part.id));
  const ringing = useSimulationView((state) => running && state.status === 'ready'
    && bells.some((part) => bell.present(part.parameters, state.parts[part.id]).symbol.active));
  const message = useBellSound(ringing);
  return ringing && message ? <div className="cl-toast"><VolumeX size={18} /><span>{message}</span></div> : null;
}

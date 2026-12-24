import { useEffect, useState } from 'react';
import { BellSound } from '../audio/bellSound';

/** 仅在实际需要蜂鸣时挂载；静音、暂停、拔线、换档或卸载立即释放声道。 */
export function MeterBuzzer() {
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const player = new BellSound(setNotice, '蜂鸣');
    const enable = () => { void player.enable(); };
    player.setRinging(true);
    enable();
    document.addEventListener('pointerup', enable, true);
    document.addEventListener('keydown', enable, true);
    return () => {
      document.removeEventListener('pointerup', enable, true);
      document.removeEventListener('keydown', enable, true);
      player.dispose();
    };
  }, []);
  return notice ? <small className="mm-audio-note">{notice}</small> : null;
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useUpdateNodeInternals, type NodeProps } from '@xyflow/react';
import { Lightbulb, Volume2, VolumeX } from 'lucide-react';
import { multimeter } from '../../parts/multimeter';
import { dialKey, dialStops, MeterFunction as F, rangeFor, type DialStop } from '../../parts/multimeter/dial';
import { meterPins } from '../../parts/multimeter/model';
import { movableRed, redInputs } from '../../parts/multimeter/probes';
import { useEditor } from '../store';
import type { PartNodeModel } from '../PartNode';
import { MeterSockets } from './MeterSockets';
import { MeterBuzzer } from './MeterBuzzer';
import { MeterDial } from './MeterDial';
import { sensorOffset, useMeter } from './useMeter';
import './meter.css';

/** 表身是可拖动区域，旋钮、背光、静音和插孔各自处理操作。 */
export function MeterNode({ data: { part, rotation, errorPins }, selected }: NodeProps<PartNodeModel>) {
  const { stop, display, leads, status } = useMeter(part);
  const [lit, setLit] = useState(false), [muted, setMuted] = useState(false);
  const face = useRef<HTMLDivElement>(null);
  const update = useUpdateNodeInternals();
  useLayoutEffect(() => { update(part.id); }, [part.id, rotation, update]);
  const on = stop.fn !== F.Off;
  const red = movableRed(leads);
  /** 15 分钟无表身操作后关机；修改档位或接线重新计时，卸载时取消。 */
  useEffect(() => {
    const element = face.current;
    if (!on || !element) return;
    let timer: number;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => useEditor.getState().setParameter(part.id, dialKey, rangeFor(F.Off).id), 15 * 60 * 1000);
    };
    reset();
    element.addEventListener('pointerdown', reset);
    element.addEventListener('keydown', reset);
    return () => { window.clearTimeout(timer); element.removeEventListener('pointerdown', reset); element.removeEventListener('keydown', reset); };
  }, [on, part, leads]);
  /** 旋钮和快捷选择共用参数写入口并支持撤销。 */
  function setStop(next: DialStop) {
    const editor = useEditor.getState();
    editor.select(part.id);
    editor.setParameter(part.id, dialKey, next.id);
  }
  return <div ref={face} className={`mm-node${selected ? ' selected' : ''}`} title={display.note}>
    <div className="mm-skin" style={{ ...multimeter.size,
      transform: `translate(-50%, -50%) rotate(${rotation}deg)` }}>
      <span className="mm-sensor" style={{ left: sensorOffset + '%' }}>NCV ▴</span>
      {meterPins.filter((p) => p.side === 'top').map((pin) => <span className="mm-pin-tag top" key={pin.id}
        style={{ left: pin.offset + '%' }}>{pin.label}</span>)}
      <div className="mm-title"><strong>{part.id}</strong><span>DIGITAL MULTIMETER</span></div>
      <div className={`mm-lcd${on && lit ? ' lit' : ''}`}><small>{on ? stop.fn : ''}</small>
        <output>{display.text}</output><span>{on ? display.unit : ''}</span></div>
      <div className="mm-tools nodrag nopan">
        <button type="button" title={muted ? '开启蜂鸣器' : '静音蜂鸣器'} onClick={() => setMuted(!muted)}>{muted ? <VolumeX /> : <Volume2 />}</button>
        <button type="button" title="切换液晶背光" onClick={() => setLit(!lit)}><Lightbulb /></button>
        <i className={display.alarm ? 'active' : ''} /><span>指示灯</span>
      </div>
      <MeterDial stop={stop} onChange={setStop} />
      <select className="mm-range nodrag nopan" title="选择功能和手动量程" value={stop.id}
        onChange={(e) => { const next = dialStops.find((s) => s.id === Number(e.target.value)); if (next) setStop(next); }}>
        {multimeter.parameters[0].choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
      </select>
      {meterPins.filter((p) => p.side === 'bottom').map((pin) => <button type="button" key={pin.id}
        className="mm-pin-tag bottom nodrag nopan" style={{ left: pin.offset + '%' }}
        disabled={!red || red === pin.id || !redInputs.includes(pin.id)} title={`把红表笔换到 ${pin.label} 孔`}
        onClick={() => useEditor.getState().replugMeter(part.id, pin.id)}>{pin.label}</button>)}
      {display.alarm && !muted && status === 'ready' && <MeterBuzzer />}
    </div>
    <MeterSockets angle={rotation} leads={leads} errorPins={errorPins} />
  </div>;
}

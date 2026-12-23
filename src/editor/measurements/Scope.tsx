import { useState } from 'react';
import 'uplot/dist/uPlot.min.css';
import type { PartInstance } from '../../circuit/document';
import { getPart } from '../../parts/registry';
import { useScopePlot } from './useScopePlot';

/** 实时示波器只保存最近的显示样本，横轴采用仿真时间而非浏览器时间。 */
export default function Scope({ part }: { /** 正在观察的元件。 */ part: PartInstance }) {
  const definition = getPart(part.type);
  const dual = definition.instrument === 'scope';
  const [channel, setChannel] = useState<'voltage' | 'current'>('voltage');
  const [port, setPort] = useState(definition.ports?.[0]?.id);
  const host = useScopePlot(part.id, definition, channel, port);

  return <section className="inspector-section scope">
    <div className="section-line"><h3>{dual ? '双通道电压' : '时域波形'}</h3>{!dual && <div className="mini-segments">
      <button className={channel === 'voltage' ? 'active' : ''} onClick={() => setChannel('voltage')}>电压</button>
      <button className={channel === 'current' ? 'active' : ''} onClick={() => setChannel('current')}>电流</button>
    </div>}</div>
    {!dual && definition.ports && <select className="parameter-choice" title="观测端口" value={port} onChange={(event) => setPort(event.target.value)}>
      {definition.ports.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
    </select>}
    {dual && <div className="scope-legend"><span>CH1</span><span>CH2</span></div>}
    <div className="scope-plot" ref={host} />
    <p className="small-note">横轴为仿真时间，显示最近的播放采样。</p>
  </section>;
}

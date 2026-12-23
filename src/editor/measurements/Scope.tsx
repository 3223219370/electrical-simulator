import { useEffect, useRef, useState } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import { useSimulationView, type SimulationView } from '../../simulation/view';
import { formatReading } from './units';

/** 实时示波器只保存最近的显示样本，横轴采用仿真时间而非浏览器时间。 */
export default function Scope({ id }: { /** 正在观察的元件。 */ id: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [channel, setChannel] = useState<'voltage' | 'current'>('voltage');
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const unit = channel === 'voltage' ? 'V' : 'A';
    const clock: number[] = [];
    const values: number[] = [];
    const axis = {
      font: '14px system-ui', stroke: '#697a89', ticks: { show: false },
      grid: { stroke: '#e5ebed', width: 1 }, gap: 4,
    };
    const graph = new uPlot({
      width: Math.max(element.clientWidth, 1), height: Math.max(element.clientHeight, 1), padding: [12, 25, 0, 1],
      legend: { show: false }, cursor: { show: false },
      scales: { x: { time: false } },
      axes: [
        { ...axis, size: 26, space: 82, values: (_, splits) => splits.map((t) => formatReading(t, 's')) },
        { ...axis, size: 78, space: 36, values: (_, splits) => splits.map((y) => formatReading(y, unit)) },
      ],
      series: [{}, { stroke: '#176b70', width: 1.7, points: { show: false } }],
    }, [[], []], element);
    let lastPaint = -Infinity;
    /** 接受已求出的当前样本；暂停保留轨迹，切换电路或回到起点时不跨接曲线。 */
    function sample(frame: SimulationView) {
      const reading = frame.parts[id];
      if (!reading || frame.status === 'error') {
        if (clock.length) { clock.length = values.length = 0; graph.setData([[], []]); }
        return;
      }
      if (frame.status !== 'ready') return;
      const previous = clock.at(-1);
      if (previous === frame.time) return;
      if (previous !== undefined && frame.time < previous) clock.length = values.length = 0;
      clock.push(frame.time);
      values.push(reading[channel]);
      if (clock.length > 160) { clock.shift(); values.shift(); }
      if (clock.length < 2 || performance.now() - lastPaint < 50) return;
      lastPaint = performance.now();
      graph.setData([clock, values]);
    }
    sample(useSimulationView.getState());
    const unsubscribe = useSimulationView.subscribe(sample);
    const observer = new ResizeObserver(() => {
      if (element.clientWidth && element.clientHeight) graph.setSize({ width: element.clientWidth, height: element.clientHeight });
    });
    observer.observe(element);
    return () => { observer.disconnect(); unsubscribe(); graph.destroy(); };
  }, [id, channel]);

  return <section className="inspector-section scope">
    <div className="section-line"><h3>时域波形</h3><div className="mini-segments">
      <button className={channel === 'voltage' ? 'active' : ''} onClick={() => setChannel('voltage')}>电压</button>
      <button className={channel === 'current' ? 'active' : ''} onClick={() => setChannel('current')}>电流</button>
    </div></div><div className="scope-plot" ref={host} />
    <p className="small-note">横轴为仿真时间，显示最近的播放采样。</p>
  </section>;
}

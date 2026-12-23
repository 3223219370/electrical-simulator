import { useEffect, useRef } from 'react';
import uPlot from 'uplot';
import type { PartDefinition } from '../../parts/definition';
import { useSimulationView, type SimulationView } from '../../simulation/view';
import { formatReading } from './units';

/** 根据元件和端口建立曲线；返回容器 ref，换通道及卸载时回收绘图、订阅和观察器。 */
export function useScopePlot(id: string, definition: PartDefinition, channel: 'voltage' | 'current', port?: string) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const dual = definition.instrument === 'scope';
    const quantity = dual ? 'voltage' : channel;
    const unit = quantity === 'voltage' ? 'V' : 'A';
    const ports = dual ? definition.ports!.map((entry) => entry.id) : [port];
    const clock: number[] = [];
    const values = ports.map(() => [] as number[]);
    const data: uPlot.AlignedData = [clock, ...values];
    const axis = { font: '14px system-ui', stroke: '#697a89', ticks: { show: false }, grid: { stroke: '#e5ebed', width: 1 }, gap: 4 };
    const graph = new uPlot({
      width: Math.max(element.clientWidth, 1), height: Math.max(element.clientHeight, 1), padding: [12, 25, 0, 1],
      legend: { show: false }, cursor: { show: false }, scales: { x: { time: false } },
      axes: [
        { ...axis, size: 26, space: 82, values: (_, splits) => splits.map((t) => formatReading(t, 's')) },
        { ...axis, size: 78, space: 36, values: (_, splits) => splits.map((y) => formatReading(y, unit)) },
      ],
      series: [{}, ...ports.map((_, index) => ({ stroke: index ? '#b87523' : '#176b70', width: 1.7, points: { show: false } }))],
    }, data, element);
    let lastPaint = -Infinity;
    /** 清空各通道的同一时间窗口，防止实验切换后曲线相连。 */
    function clear() {
      clock.length = 0;
      for (const series of values) series.length = 0;
      lastPaint = -Infinity;
      graph.setData(data);
    }
    /** 只采集已发布帧，暂停补绘最后一帧；求解等待不添加重复时间点。 */
    function sample(frame: SimulationView) {
      if (frame.status === 'idle' || frame.status === 'error') { clear(); return; }
      if (frame.status !== 'ready' && frame.status !== 'paused') return;
      const reading = frame.parts[id];
      const samples = ports.map((key) => (key ? reading?.ports?.[key] : reading)?.[quantity]);
      if (samples.some((value) => value === undefined || !Number.isFinite(value))) { clear(); return; }
      if (frame.time < (clock.at(-1) ?? -Infinity)) clear();
      if (clock.at(-1) !== frame.time) {
        clock.push(frame.time);
        values.forEach((series, index) => series.push(samples[index]!));
        if (clock.length > 160) { clock.shift(); values.forEach((series) => series.shift()); }
      }
      if (clock.length < 2 || (frame.status !== 'paused' && performance.now() - lastPaint < 50)) return;
      lastPaint = performance.now();
      graph.setData(data);
    }
    sample(useSimulationView.getState());
    const unsubscribe = useSimulationView.subscribe(sample);
    const observer = new ResizeObserver(() => {
      if (element.clientWidth && element.clientHeight) graph.setSize({ width: element.clientWidth, height: element.clientHeight });
    });
    observer.observe(element);
    return () => { observer.disconnect(); unsubscribe(); graph.destroy(); };
  }, [id, definition, channel, port]);
  return host;
}

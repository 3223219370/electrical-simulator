import { useId } from 'react';
import { dialStops, MeterFunction as F, type DialStop } from '../../parts/multimeter/dial';

const legends: Partial<Record<F, string>> = { [F.Diode]: '▶|', [F.Continuity]: ')))' };
const warmBands = new Set([F.Vdc, F.Iac, F.Cap, F.Continuity, F.Diode]);

/** 在盘面上给同一功能划出连续色带，指针所指的细刻度对应实际量程。 */
const bands = dialStops.flatMap((stop, i) => {
  if (i > 0 && dialStops[i - 1]?.fn === stop.fn) return [];
  const count = dialStops.filter((entry) => entry.fn === stop.fn).length;
  return [{ fn: stop.fn, angle: (i + (count - 1) / 2) * 360 / dialStops.length }];
});
/** SVG 表盘坐标，零位在正上方。 */
function dialPoint(angle: number, radius: number) {
  const rad = angle * Math.PI / 180;
  return { x: 100 + Math.sin(rad) * radius, y: 100 - Math.cos(rad) * radius };
}
/** 点击刻度或转动旋钮选档，方向键可逐个档位微调；一次操作只提交一次。 */
export function MeterDial({ stop, onChange }: {
  /** 当前选中的稳定量程。 */ stop: DialStop;
  /** 提交用户选定的量程。 */ onChange: (stop: DialStop) => void;
}) {
  const index = dialStops.indexOf(stop), gradient = useId();
  /** 使用 SVG 当前变换矩阵将指针还原为表盘坐标，兼容缩放及元件旋转。 */
  function selectPoint(svg: SVGSVGElement, x: number, y: number) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(x, y).matrixTransform(matrix.inverse());
    if (Math.hypot(p.x - 100, p.y - 100) < 12) return;
    const angle = Math.atan2(p.x - 100, 100 - p.y) / (2 * Math.PI);
    onChange(dialStops[(Math.round(angle * dialStops.length) + dialStops.length) % dialStops.length]!);
  }
  return <svg className="mm-dial nodrag nopan" viewBox="0 0 200 200" tabIndex={0}
    onPointerDown={(e) => { if (e.button === 0) { e.stopPropagation(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId); } }}
    onPointerUp={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId); selectPoint(e.currentTarget, e.clientX, e.clientY);
    } }}
    onKeyDown={(e) => {
      const forward = ['ArrowRight', 'ArrowUp'].includes(e.key), back = ['ArrowLeft', 'ArrowDown'].includes(e.key);
      const step = Number(forward) - Number(back);
      if (step) { e.preventDefault(); e.stopPropagation(); onChange(dialStops[(index + step + dialStops.length) % dialStops.length]!); }
    }}>
    <title>{stop.fn} · {stop.label}（点击刻度，或拖动后松开）</title>
    <defs><linearGradient id={gradient} x2=".8" y2="1"><stop stopColor="#555b5c" /><stop offset="1" stopColor="#222628" /></linearGradient></defs>
    <circle cx="100" cy="100" r="72" fill="#171b1c" stroke="#66685f" />
    {dialStops.map((entry, i) => {
      const angle = i * 360 / dialStops.length;
      const color = warmBands.has(entry.fn) ? '#d9a947' : '#c2cbc7';
      const value = entry.limit ? entry.label.replace(/(Hz|V|A|Ω|F)$/, '').replace(' ', '') : '';
      return <g key={entry.id} transform={`rotate(${angle} 100 100)`}><title>{entry.fn} · {entry.label}</title>
        <path d="M94 29h12" stroke={entry === stop ? '#ffd58a' : color} strokeWidth="4" />
        {value && <text x="100" y="38" textAnchor="middle" fill={color} className="mm-graduation"
          transform={angle > 90 && angle < 270 ? 'rotate(180 100 36)' : undefined}>{value}</text>}
      </g>;
    })}
    {bands.map(({ fn, angle }) => {
      const p = dialPoint(angle, 87);
      return <text key={fn} x={p.x} y={p.y} dy="0.35em" textAnchor="middle" fill={fn === stop.fn ? '#ffd17b' : '#dfdfd1'}>{legends[fn] ?? fn}</text>;
    })}
    <circle cx="100" cy="100" r="59" fill={`url(#${gradient})`} stroke="#111618" strokeWidth="4" />
    <g transform={`rotate(${index * 360 / dialStops.length} 100 100)`}>
      <rect x="87" y="45" width="26" height="104" rx="11" fill="#202527" stroke="#696e6c" />
      <path d="M100 47v16" stroke="#ffbd54" strokeWidth="5" strokeLinecap="round" />
    </g>
  </svg>;
}

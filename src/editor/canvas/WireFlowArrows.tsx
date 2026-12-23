import { useContext, useLayoutEffect, useRef } from 'react';
import { ElectronMotion } from './ElectronFlow';
import { movingChevrons } from './wireChevrons';

/** 导线和移动箭头使用同一条真实路由，包括圆角与跨线桥；父级遮罩负责下穿缺口。 */
export function WireFlowArrows({ id, path }: {
  /** 拿取该导线的有符号电流。 */ id: string;
  /** 路由器生成的可见 SVG 路径。 */ path: string;
}) {
  const register = useContext(ElectronMotion);
  const trace = useRef<SVGPathElement>(null), arrows = useRef<SVGPathElement>(null);
  const phase = useRef(0.5);
  useLayoutEffect(() => {
    const guide = trace.current, ink = arrows.current;
    if (!register || !guide || !ink) return;
    const length = guide.getTotalLength();
    if (!(length > 0)) { ink.removeAttribute('d'); return; }
    // 端子附近留出箭头尖端的空间；极长导线也限制同屏绘制数量。
    const margin = Math.min(4, length / 4);
    const count = Math.max(1, Math.min(32, Math.round(length / 42)));
    const pitch = (length - 2 * margin) / count;
    let direction: number | undefined;
    return register(id, (speed, seconds) => {
      const next = Math.sign(speed);
      if (next === 0) {
        if (direction !== 0) ink.removeAttribute('d');
      } else if (seconds > 0 || next !== direction) {
        // 相位始终位于相邻箭头之间。交流反向时在原处转向，不从导线端点重播。
        const offset = phase.current + speed * seconds / pitch;
        phase.current = offset - Math.floor(offset);
        ink.setAttribute('d', movingChevrons(guide, length, margin, pitch, count, phase.current, next));
      }
      direction = next;
    });
  }, [id, path, register]);
  return <>
    <path ref={trace} d={path} className="circuit-wire-trace" />
    <path ref={arrows} className="circuit-wire-electrons" />
  </>;
}

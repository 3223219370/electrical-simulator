import { useCallback, useEffect, useRef } from 'react';
import { getViewportForBounds, Panel, useReactFlow, useStore, type Rect } from '@xyflow/react';
import { Maximize, Minus, Plus } from 'lucide-react';
import { useEditor } from '../store';

/** 有效缩放范围与 React Flow 的限制一致。 */
export const ZOOM_RANGE = { min: 0.025, max: 3 };

/** 自动适配所需状态；正常移动或采样时保持用户的视口。 */
interface ViewportProps {
  /** 完整电路范围，包括外围导线。 */
  bounds: Rect | null;
  /** 可按现有边界适配；接线异常时无需等待布线。 */
  ready: boolean;
}

/** 首次进入或加载/整理/清空后适配一次，其余时刻只响应用户自己的缩放或适配操作。 */
export function CanvasViewport({ bounds, ready }: ViewportProps) {
  const { setViewport, zoomIn, zoomOut, viewportInitialized } = useReactFlow();
  const width = useStore((s) => s.width), height = useStore((s) => s.height);
  const zoom = useStore((s) => s.transform[2]);
  const viewportKey = useEditor((s) => s.viewportKey);
  const fittedKey = useRef<number | undefined>(undefined);
  const fit = useCallback(() => {
    const viewport = bounds ? getViewportForBounds(bounds, width, height, ZOOM_RANGE.min, 1.25, 0.22)
      : { x: 0, y: 0, zoom: 1 };
    // React Flow 的视口方法以 boolean 表示是否已就绪。
    return setViewport(viewport);
  }, [bounds, width, height, setViewport]);
  useEffect(() => {
    if (!ready || !viewportInitialized || !width || !height || fittedKey.current === viewportKey) return;
    fittedKey.current = viewportKey;
    void fit();
  }, [fit, ready, viewportInitialized, viewportKey, width, height]);
  return <Panel position="bottom-left" className="circuit-zoom">
    <button type="button" title="缩小" disabled={zoom <= ZOOM_RANGE.min} onClick={() => zoomOut()}><Minus size={16} /></button>
    <output title="当前缩放">{Math.round(zoom * 100)}%</output>
    <button type="button" title="放大" disabled={zoom >= ZOOM_RANGE.max} onClick={() => zoomIn()}><Plus size={16} /></button>
    <span className="zoom-divider" />
    <button type="button" title="适配完整电路" onClick={fit}><Maximize size={15} /></button>
  </Panel>;
}

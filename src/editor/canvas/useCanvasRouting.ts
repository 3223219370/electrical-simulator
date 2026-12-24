import { useCallback, useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { CircuitDocument } from '../../circuit/document';
import { useEditor } from '../store';
import type { WireDrawing } from './bridges';
import { drawingBounds, makeConnections, makeShapes } from './routeScene';
import type { WirePreview } from './useWireDrag';
import { useWireRoutes } from './useWireRoutes';

const noPaths = new Map<string, WireDrawing>();

/** 将手势预览与异步避障结果对应起来。只有松手位置的有效回包才能成为一次历史编辑。 */
export function useCanvasRouting(project: CircuitDocument, selectedWireId: string | null) {
  const [requested, setRequested] = useState<WirePreview | null>(null);
  const [rejected, setRejected] = useState<WirePreview | null>(null);
  const previewWire = useCallback((next: WirePreview | null) => { setRejected(null); setRequested(next); }, []);
  const draft = requested?.base === project && requested.id === selectedWireId ? requested : null;
  const id = draft?.id;
  const candidate = draft && !draft.blocked ? draft.guides : undefined;
  const guides = useMemo(() => id && candidate ? { ...project.wireGuides, [id]: candidate } : project.wireGuides,
    [id, candidate, project.wireGuides]);
  const { circuit, positions, rotations } = project;
  // 电气参数不改变端子几何；编号和类型未变时复用布线输入。
  const partTypes = useEditor(useShallow((state) => new Map(state.project.circuit.parts.map(({ id, type }) => [id, type]))));
  const shapes = useMemo(() => makeShapes(partTypes, positions, rotations), [partTypes, positions, rotations]);
  const links = useMemo(() => makeConnections(circuit.wires), [circuit.wires]);
  const scene = useMemo(() => ({ shapes, wires: links, guides }), [shapes, links, guides]);
  const { finished, error } = useWireRoutes(scene);
  const current = finished?.scene === scene;

  useEffect(() => {
    if (rejected && (rejected.base !== project || rejected.id !== selectedWireId)) setRejected(null);
    if (requested && !draft) { setRequested(null); return; }
    if (!draft?.released || (!current && !error)) return;
    const editor = useEditor.getState();
    // 已切换项目/选中项时丢弃迟到的回包，即使目标线的 id 恰巧相同。
    if (editor.project === draft.base && editor.selectedWireId === draft.id) {
      if (current && finished.drawings.has(draft.id)) editor.setWireLayout(guides);
      else setRejected(draft);
    }
    setRequested(null);
  }, [requested, draft, current, finished, error, guides, rejected, project, selectedWireId]);

  const paths = !error && finished?.scene.wires === links ? finished.drawings : noPaths;
  const bounds = useMemo(() => drawingBounds(shapes, paths), [shapes, paths]);
  const pending = !current && !error;
  let notice = current ? finished.message : '';
  if (!finished && links.length) notice = '正在布线…';
  if (draft?.released && pending) notice = '正在确认走线…';
  if (rejected?.base === project && rejected.id === selectedWireId) notice = '无法按这个位置完成避障，已保留原走线。';
  if (error && links.length) notice = error;
  if (draft?.blocked) notice = '这个位置被元件占用，松手将保留原走线。';
  return { draft, previewWire, paths, bounds, pending, notice, ready: !pending || !links.length };
}

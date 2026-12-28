import { useMemo, type DragEvent } from 'react';
import {
  Background, BackgroundVariant, ConnectionLineType, ConnectionMode, Panel, ReactFlow, useReactFlow, type NodeChange,
} from '@xyflow/react';
import { getWireColor } from '../circuit/document';
import type { Circuit } from '../circuit/document';
import { getPart, parts } from '../parts/registry';
import { PartNode, type PartNodeModel } from './PartNode';
import { partDragType } from './Palette';
import { useEditor } from './store';
import { useSimulationView } from '../simulation/view';
import { getPartSize } from './canvas/geometry';
import { CircuitWire, type CircuitEdge } from './canvas/CircuitWire';
import { ElectronFlow } from './canvas/ElectronFlow';
import { CanvasViewport, ZOOM_RANGE } from './canvas/CanvasViewport';
import { useCanvasRouting } from './canvas/useCanvasRouting';
import './canvas/canvas.css';

const nodeTypes = { part: PartNode };
const edgeTypes = { wire: CircuitWire };
const proOptions = { hideAttribution: true };
const grid: [number, number] = [12, 12];

/** 每个逻辑端子按实际关联边计数；仅共享端子显示实心分支点。 */
function sharedPins(wires: Circuit['wires']) {
  const seen = new Map<string, Set<string>>(), shared = new Map<string, Set<string>>();
  for (const wire of wires) for (const { partId, pinId } of [wire.from, wire.to]) {
    const existing = seen.get(partId) ?? new Set<string>();
    if (existing.has(pinId)) {
      const sharedAtPart = shared.get(partId) ?? new Set<string>();
      shared.set(partId, sharedAtPart.add(pinId));
    }
    seen.set(partId, existing.add(pinId));
  }
  return shared;
}

/** 稳定的受控画布：编辑文档决定拓扑，几何交给工作线程，仿真采样不触发布线。 */
export function CircuitCanvas() {
  const project = useEditor((s) => s.project);
  const selectedId = useEditor((s) => s.selectedId), selectedWireId = useEditor((s) => s.selectedWireId);
  const { add, move, connect, select, selectWire, beginMove, endMove } = useEditor.getState();
  const { screenToFlowPosition } = useReactFlow();
  const { circuit, positions, rotations, wireColors } = project;
  const { draft, previewWire, paths, bounds, pending, notice, ready } = useCanvasRouting(project, selectedWireId);
  const shared = useMemo(() => sharedPins(circuit.wires), [circuit.wires]);
  const targets = useSimulationView((s) => s.wiringTargets);
  const nodes = useMemo<PartNodeModel[]>(() => circuit.parts.map((part) => ({
    id: part.id, type: 'part', position: positions[part.id]!, ...getPartSize(getPart(part.type), rotations?.[part.id]), selected: selectedId === part.id,
    className: targets?.has(part.id) ? 'wiring-error-node' : undefined,
    data: { part, rotation: rotations?.[part.id] ?? 0, sharedPins: shared.get(part.id), errorPins: targets?.get(part.id) },
  })), [circuit.parts, positions, rotations, shared, selectedId, targets]);
  const wires = useMemo<CircuitEdge[]>(() => circuit.wires.map(({ id, from, to }) => ({
    id, type: 'wire', source: from.partId, sourceHandle: from.pinId, target: to.partId, targetHandle: to.pinId,
    selected: selectedWireId === id, data: { color: getWireColor(wireColors, id), drawing: paths.get(id), pending,
      preview: previewWire, draft: draft?.id === id ? draft : undefined },
  })), [circuit.wires, wireColors, paths, selectedWireId, pending, draft, previewWire]);

  /** 拖动过程更新位置；React Flow 尺寸、焦点等都不写进文档。 */
  function moveNodes(changes: NodeChange<PartNodeModel>[]) {
    for (const change of changes) {
      if (change.type === 'position' && change.position) move(change.id, change.position);
      if (change.type === 'select' && change.selected) select(change.id);
    }
  }

  /** 屏幕坐标去除平移和缩放后，令元件中心落在指针处，并保持左上角落在网格。 */
  function dropPart(event: DragEvent<HTMLElement>) {
    if (!event.dataTransfer.types.includes(partDragType)) return;
    event.preventDefault();
    const type = event.dataTransfer.getData(partDragType);
    if (!parts.some((part) => part.type === type)) return;
    const size = getPartSize(getPart(type));
    const center = screenToFlowPosition({ x: event.clientX, y: event.clientY }, { snapToGrid: false });
    add(type, { x: Math.round((center.x - size.width / 2) / grid[0]) * grid[0],
      y: Math.round((center.y - size.height / 2) / grid[1]) * grid[1] });
  }

  return <section className="canvas circuit-canvas" onDrop={dropPart} onDragOver={(event) => {
    if (event.dataTransfer.types.includes(partDragType)) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; }
  }}>
    <ElectronFlow><ReactFlow nodes={nodes} edges={wires} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onNodesChange={moveNodes}
      onEdgesChange={(changes) => { for (const c of changes) if (c.type === 'select' && c.selected) selectWire(c.id); }}
      onNodeDragStart={(_, node) => { select(node.id); beginMove(); }} onNodeDragStop={endMove}
      connectionMode={ConnectionMode.Loose} connectionLineType={ConnectionLineType.SmoothStep}
      onConnect={({ source, sourceHandle, target, targetHandle }) => {
        if (sourceHandle && targetHandle) connect({ partId: source, pinId: sourceHandle }, { partId: target, pinId: targetHandle });
      }} onNodeClick={(_, node) => select(node.id)} onEdgeClick={(_, wire) => selectWire(wire.id)} onPaneClick={() => select(null)}
      minZoom={ZOOM_RANGE.min} maxZoom={ZOOM_RANGE.max} snapToGrid snapGrid={grid} edgesReconnectable={false}
      deleteKeyCode={null} panActivationKeyCode={null} selectionKeyCode={null} multiSelectionKeyCode={null} proOptions={proOptions}>
      <Background variant={BackgroundVariant.Dots} gap={18} size={1.05} color="#cbd7d7" />
      {/* 错误端子随节点立即可用；先完成初始适配，迟到的布线结果便不会覆盖用户的定位。 */}
      <CanvasViewport bounds={bounds} ready={ready || targets !== undefined} />
      {notice && <Panel position="top-left" className="circuit-routing-note">{notice}</Panel>}
      {circuit.wires.length > 0 && <Panel position="bottom-right" className="circuit-flow-key"><span>➜</span>电子流向</Panel>}
    </ReactFlow></ElectronFlow>
  </section>;
}

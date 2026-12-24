import { Graph, layout, type GraphLabel, type NodeLabel, type EdgeLabel } from '@dagrejs/dagre';
import type { CircuitDocument, Point } from '../circuit/document';
import { getPart } from '../parts/registry';
import { getPartSize } from './canvas/geometry';

/** 仅输出显示坐标；给符号、读数和正交走线预留空间，不写回电气拓扑。 */
export function arrangeCircuit(project: CircuitDocument): Record<string, Point> {
  const graph = new Graph<GraphLabel, NodeLabel, EdgeLabel>({ multigraph: true });
  graph.setGraph({ rankdir: 'LR', nodesep: 76, ranksep: 110, edgesep: 28, marginx: 36, marginy: 42 });
  for (const part of project.circuit.parts) graph.setNode(part.id, { ...getPartSize(getPart(part.type), project.rotations?.[part.id]) });
  for (const wire of project.circuit.wires) {
    graph.setEdge(wire.from.partId, wire.to.partId, {}, wire.id);
  }
  layout(graph);
  return Object.fromEntries(graph.nodes().map((id) => {
    const node = graph.node(id);
    if (node.x === undefined || node.y === undefined || node.width === undefined || node.height === undefined) {
      throw new Error(`整理失败：缺少 ${id} 的布局坐标或尺寸`);
    }
    return [id, {
      x: Math.round((node.x - node.width / 2) / 12) * 12,
      y: Math.round((node.y - node.height / 2) / 12) * 12,
    }];
  }));
}

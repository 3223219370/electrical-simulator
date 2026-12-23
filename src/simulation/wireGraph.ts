/** 导线按绘制方向，接地支线按 g → 公共参考端。 */
export interface Link {
  /** 电流记录所在的导线或地符号编号。 */
  id: string;
  /** 用来区分导线与隐式接地支线。 */
  ground: boolean;
  /** 正参考端序号。 */
  from: number;
  /** 负参考端序号。 */
  to: number;
}

/** 后序累加子树电流所需的一步；环内边无法唯一分配电流。 */
export interface FlowStep {
  /** 已累计完成的子树节点。 */
  child: number;
  /** 接收累计电流的父节点。 */
  parent: number;
  /** 割边才有唯一读数。 */
  bridge?: Link;
}

/** 非递归 Tarjan 查桥；按边编号而非父端点跳过来边，因此支持平行导线。 */
export function analyzeWires(size: number, reference: number, links: Link[]) {
  const adjacent: number[][] = Array.from({ length: size }, () => []);
  links.forEach(({ from, to }, i) => { adjacent[from]!.push(i); adjacent[to]!.push(i); });
  const visited = new Int32Array(size);
  const lowest = new Int32Array(size);
  const net = new Int32Array(size);
  const offsets = new Int32Array(size);
  const parentEdge = new Int32Array(size).fill(-1);
  const postorder: FlowStep[] = [];
  let stamp = 0;
  let netCount = 0;
  // 参考端优先，保证其整个导通网络使用 SPICE 节点 0。
  for (let rootIndex = -1; rootIndex < size; rootIndex++) {
    const root = rootIndex < 0 ? reference : rootIndex;
    if (visited[root]) continue;
    const group = netCount++;
    const stack = [root];
    net[root] = group;
    visited[root] = lowest[root] = ++stamp;
    while (stack.length) {
      const v = stack[stack.length - 1]!;
      const edgeId = adjacent[v]![offsets[v]!];
      if (edgeId === undefined) {
        stack.pop();
        const parent = stack[stack.length - 1];
        if (parent === undefined) continue;
        const bridge = lowest[v]! > visited[parent]! ? links[parentEdge[v]!] : undefined;
        postorder.push({ child: v, parent, bridge });
        lowest[parent] = Math.min(lowest[parent]!, lowest[v]!);
        continue;
      }
      offsets[v] = offsets[v]! + 1;
      if (edgeId === parentEdge[v]) continue;
      const edge = links[edgeId]!;
      const other = edge.from === v ? edge.to : edge.from;
      if (visited[other]) {
        lowest[v] = Math.min(lowest[v]!, visited[other]!);
        continue;
      }
      net[other] = group;
      visited[other] = lowest[other] = ++stamp;
      parentEdge[other] = edgeId;
      stack.push(other);
    }
  }
  return { net, netCount, postorder };
}

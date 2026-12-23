import { useStoreApi } from '@xyflow/react';
import { CircuitBoard } from 'lucide-react';
import type { Point } from '../circuit/document';
import type { PartDefinition } from '../parts/definition';
import { PartCategory } from '../parts/categories';
import { parts } from '../parts/registry';
import { useEditor } from './store';
import { PART_SIZE } from './canvas/geometry';

/** 本应用内部的拖放数据标识。 */
export const partDragType = 'application/x-circuitlab-part';

const groups = Object.values(PartCategory).map((name) => ({ name, entries: parts.filter((part) => part.category === name) }));

const nearby = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const;

/** 优先在当前视口中心附近找空位；邻近格已满时另起一行。 */
function findPlacement(center: Point, occupied: Point[]): Point {
  const origin = { x: Math.round(center.x / 12) * 12, y: Math.round(center.y / 12) * 12 };
  const pitch = Math.ceil((PART_SIZE.height + 24) / 12) * 12;
  for (const [x, y] of nearby) {
    const point = { x: origin.x + x * (PART_SIZE.width + 24), y: origin.y + y * pitch };
    const overlaps = occupied.some((p) => Math.abs(p.x - point.x) < PART_SIZE.width + 8 && Math.abs(p.y - point.y) < PART_SIZE.height + 8);
    if (!overlaps) return point;
  }
  const bottom = occupied.reduce((max, p) => Math.max(max, p.y), origin.y);
  return { x: origin.x, y: Math.ceil(bottom / 12) * 12 + pitch };
}

/** 元件库卡片；点击与拖放共用同一注册类型。 */
function PaletteItem({ definition, onAdd }: {
  /** 当前注册元件。 */ definition: PartDefinition;
  /** 点击时按当前视口找空位。 */ onAdd: (type: string) => void;
}) {
  const { Symbol, type, name } = definition;
  return <button className="library-item" draggable title={definition.description}
    onClick={() => onAdd(type)} onDragStart={(event) => {
      event.dataTransfer.setData(partDragType, type);
      event.dataTransfer.effectAllowed = 'copy';
    }}>
    <span className="library-symbol"><Symbol /></span><span>{name}</span>
  </button>;
}

/** 目录顺序和内容都来自元件注册表，无需为新增型号修改界面。 */
export function Palette() {
  const flow = useStoreApi();
  /** 在点击发生时读取视口，平移缩放不会令目录反复渲染。 */
  function addAtCenter(type: string) {
    const { width, height, transform: [x, y, zoom] } = flow.getState();
    const editor = useEditor.getState();
    const center = { x: (width / 2 - x) / zoom - PART_SIZE.width / 2, y: (height / 2 - y) / zoom - PART_SIZE.height / 2 };
    editor.add(type, findPlacement(center, Object.values(editor.project.positions)));
  }
  return <aside className="library side-panel">
    <div className="side-title"><CircuitBoard size={17} /><h2>元件库</h2><span className="count">{parts.length}</span></div>
    <p className="panel-caption">拖入画布，或点击添加</p>
    <div className="library-groups">{groups.map(({ name, entries }) =>
      <section className="library-group" key={name}>
        <h3>{name}<span className="count">{entries.length}</span></h3>
        <div className="library-grid">{entries.map((definition) =>
          <PaletteItem key={definition.type} definition={definition} onAdd={addAtCenter} />)}</div>
        {name === PartCategory.Reference && <p className="small-note library-wire-note">导线：拖动一个接线端子到另一个端子即可连接。</p>}
      </section>)}</div>
  </aside>;
}

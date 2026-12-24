import { useStoreApi } from '@xyflow/react';
import { ChevronDown, ChevronRight, CircuitBoard, Search, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Point } from '../circuit/document';
import type { PartDefinition, PartSize } from '../parts/definition';
import { PartCategory } from '../parts/categories';
import { getPart, parts } from '../parts/registry';
import { useEditor } from './store';
import { getPartSize } from './canvas/geometry';

/** 本应用内部的拖放数据标识。 */
export const partDragType = 'application/x-circuitlab-part';

const groups = Object.values(PartCategory).map((name) => ({ name, entries: parts.filter((part) => part.category === name) }));

const nearby = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const;

/** 优先在当前视口中心附近找空位；邻近格已满时另起一行。 */
function findPlacement(center: Point, size: PartSize, occupied: readonly (Point & PartSize)[]): Point {
  const origin = { x: Math.round(center.x / 12) * 12, y: Math.round(center.y / 12) * 12 };
  const pitch = Math.ceil((size.height + 24) / 12) * 12;
  for (const [x, y] of nearby) {
    const point = { x: origin.x + x * (size.width + 24), y: origin.y + y * pitch };
    const overlaps = occupied.some((p) => point.x < p.x + p.width + 8 && point.x + size.width + 8 > p.x
      && point.y < p.y + p.height + 8 && point.y + size.height + 8 > p.y);
    if (!overlaps) return point;
  }
  const bottom = occupied.reduce((max, p) => Math.max(max, p.y + p.height), origin.y);
  return { x: origin.x, y: Math.ceil((bottom + 24) / 12) * 12 };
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

/** 分类标题控制本组显隐，元件和接线说明随分类一起收起。 */
function PaletteGroup({ name, entries, collapsed, onToggle, onAdd }: {
  /** 注册表中的分类名称。 */ name: PartCategory;
  /** 当前搜索条件下匹配的元件。 */ entries: readonly PartDefinition[];
  /** 当前分类是否收起。 */ collapsed: boolean;
  /** 切换当前分类的展开状态。 */ onToggle: () => void;
  /** 按现有规则添加元件到画布。 */ onAdd: (type: string) => void;
}) {
  return <section className="library-group">
    <h3><button type="button" className="library-group-toggle" onClick={onToggle}
      title={`${collapsed ? '展开' : '收起'}${name}`}>
      {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
      <span>{name}</span><span className="count">{entries.length}</span>
    </button></h3>
    {!collapsed && <>
      <div className="library-grid">{entries.map((definition) =>
        <PaletteItem key={definition.type} definition={definition} onAdd={onAdd} />)}</div>
      {name === PartCategory.Reference && <p className="small-note library-wire-note">导线：拖动一个接线端子到另一个端子即可连接。</p>}
    </>}
  </section>;
}

/** 目录顺序和内容都来自元件注册表，无需为新增型号修改界面。 */
export function Palette() {
  const flow = useStoreApi();
  const searchInput = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<PartCategory[]>([]);
  const query = search.trim().toLowerCase();
  const visibleGroups = groups.map(({ name, entries }) => ({
    name,
    entries: entries.filter((part) => name.toLowerCase().includes(query) || part.name.toLowerCase().includes(query)),
  })).filter(({ entries }) => entries.length > 0);
  const visibleCount = visibleGroups.reduce((total, group) => total + group.entries.length, 0);

  /** 搜索条件改变时展开分类，避免匹配的元件被旧的折叠状态隐藏。 */
  function updateSearch(value: string) {
    setSearch(value);
    setCollapsedCategories([]);
  }

  /** 分类独立切换，使用最新状态处理连续点击。 */
  function toggleCategory(category: PartCategory) {
    setCollapsedCategories((current) => current.includes(category)
      ? current.filter((name) => name !== category)
      : [...current, category]);
  }

  /** 在点击发生时读取视口，平移缩放不会令目录反复渲染。 */
  function addAtCenter(type: string) {
    const { width, height, transform: [x, y, zoom] } = flow.getState();
    const editor = useEditor.getState();
    const size = getPartSize(getPart(type));
    const center = { x: (width / 2 - x) / zoom - size.width / 2, y: (height / 2 - y) / zoom - size.height / 2 };
    const occupied = editor.project.circuit.parts.map((part) => ({
      ...editor.project.positions[part.id]!, ...getPartSize(getPart(part.type), editor.project.rotations?.[part.id]),
    }));
    editor.add(type, findPlacement(center, size, occupied));
  }
  return <aside className="library side-panel">
    <div className="side-title"><CircuitBoard size={17} /><h2>元件库</h2>
      <span className="count">{query ? `${visibleCount}/${parts.length}` : parts.length}</span></div>
    <p className="panel-caption">拖入画布，或点击添加</p>
    <div className="library-search">
      <Search size={16} />
      <input ref={searchInput} type="search" value={search} placeholder="搜索元件或分类" autoComplete="off"
        onChange={(event) => updateSearch(event.target.value)} />
      {search && <button type="button" className="icon-button library-search-clear" title="清空搜索"
        onClick={() => { updateSearch(''); searchInput.current?.focus(); }}><X size={16} /></button>}
    </div>
    <div className="library-groups">{visibleGroups.length > 0 ? visibleGroups.map(({ name, entries }) =>
      <PaletteGroup key={name} name={name} entries={entries} collapsed={collapsedCategories.includes(name)}
        onToggle={() => toggleCategory(name)} onAdd={addAtCenter} />)
      : <p className="library-empty">未找到匹配元件，试试其他关键词</p>}</div>
  </aside>;
}

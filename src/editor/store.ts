import { create } from 'zustand';
import { DEFAULT_WIRE_COLOR, DOCUMENT_VERSION, getWireColor } from '../circuit/document';
import type { CircuitDocument, PartInstance } from '../circuit/document';
import { appendPart, appendWire, remainingWireSettings, removePart } from '../circuit/edit';
import { createExample } from '../projects/example';
import { createPart, getPart } from '../parts/registry';
import type { DamageMap } from '../simulation/ratings';
import { appendClipboardPart, readPartClipboard } from './clipboard';
import type { PartClipboard } from './clipboard';
import type { EditorState } from './editorState';
import { ProjectHistory } from './history';
import { replugMeter } from '../parts/multimeter/probes';
import { arrangeCircuit } from './layout';

const quarterTurns = { 0: 90, 90: 180, 180: 270, 270: 0 } as const;
const noDamage: DamageMap = new Map();
const noMutedBells: ReadonlySet<string> = new Set();

/** 删除实例时一并丢弃运行状态，以免后来重用编号的新元件继承损坏。 */
function pruneDamage(damage: DamageMap, parts: CircuitDocument['circuit']['parts']): DamageMap {
  if (!damage.size) return damage;
  const ids = new Set(parts.map((part) => part.id));
  const remaining = [...damage].filter(([id]) => ids.has(id));
  return remaining.length === damage.size ? damage : new Map(remaining);
}

/** 区分普通编辑、带电操作和替换整个实验；不能靠比较两张图是否相似来猜。 */
interface EditOptions {
  /** 操作完成后适配整个电路。 */
  fit?: boolean;
  /** 即使图完全相同，载入也开启一次独立实验。 */
  newExperiment?: boolean;
  /** 在当前物理时刻拨动开关等控制量。 */
  preserveEnergy?: boolean;
}

/** 文档和编辑历史的唯一写入入口。布局变更不改变 circuit 的引用，因而不触发求解。 */
export const useEditor = create<EditorState>((set, get) => {
  const history = new ProjectHistory();
  let beforeMove: CircuitDocument | null = null;
  // 只保留一份快照，允许清空或切换实验后粘贴；不写入存档和撤销历史。
  let clipboard: PartClipboard | null = null;

  /** 整次拖动只记录一次，无移动的点击不占用历史。 */
  function endMove() {
    if (beforeMove && beforeMove !== get().project) {
      history.record(beforeMove);
      set(history.availability);
    }
    beforeMove = null;
  }

  /** 同步选择和视口；不把已经被删掉的实例保留在属性栏。 */
  function apply(project: CircuitDocument, options: EditOptions = {}) {
    const state = get();
    const electrical = project.circuit !== state.project.circuit || project.mode !== state.project.mode;
    const restart = options.newExperiment || (electrical && !options.preserveEnergy);
    const selectedId = project.circuit.parts.some((p) => p.id === state.selectedId) ? state.selectedId : null;
    const selectedWireId = project.circuit.wires.some((w) => w.id === state.selectedWireId) ? state.selectedWireId : null;
    let damage = state.damage;
    if (options.newExperiment) damage = noDamage;
    else if (project.circuit.parts !== state.project.circuit.parts) damage = pruneDamage(damage, project.circuit.parts);
    let mutedBells = state.mutedBells;
    if (options.newExperiment) mutedBells = noMutedBells;
    else if (project.circuit.parts !== state.project.circuit.parts && mutedBells.size) {
      const remaining = new Set(project.circuit.parts.filter((part) => mutedBells.has(part.id)).map((part) => part.id));
      if (remaining.size !== mutedBells.size) mutedBells = remaining;
    }
    set({
      project, selectedId, selectedWireId, damage, mutedBells, ...history.availability,
      analysisEpoch: state.analysisEpoch + Number(Boolean(restart)), viewportKey: state.viewportKey + Number(Boolean(options.fit)),
    });
  }

  /** 一个可撤销的文档级操作；没有实际变化时不重置重做栈。 */
  function commit(project: CircuitDocument, options: EditOptions = {}) {
    endMove();
    if (project === get().project && !options.newExperiment) return;
    if (project !== get().project) history.record(get().project, options.newExperiment);
    apply(project, options);
  }

  /** 参数表单和重置走同一次性提交入口，接线、布局与损坏状态不属于此次编辑。 */
  function replaceParameters(project: CircuitDocument, part: PartInstance, parameters: PartInstance['parameters'], preserveEnergy?: boolean) {
    const parts = project.circuit.parts.map((item) => item === part ? { ...part, parameters } : item);
    commit({ ...project, circuit: { ...project.circuit, parts } }, { preserveEnergy });
  }

  /** 加载示例/存档后默认显示第一个元件，避免属性栏沿用上一张图的选择。 */
  function replace(project: CircuitDocument) {
    commit(project, { fit: true, newExperiment: true });
    set({ selectedId: project.circuit.parts[0]?.id ?? null, selectedWireId: null });
  }

  /** 普通粘贴与快速复制共用一次文档提交，随后选中新实例。 */
  function paste(snapshot: PartClipboard | null) {
    if (!snapshot) return;
    const project = appendClipboardPart(get().project, snapshot);
    commit(project);
    get().select(project.circuit.parts.at(-1)!.id);
  }

  const initial = createExample();
  return {
    project: initial, selectedId: initial.circuit.parts[0]?.id ?? null, selectedWireId: null,
    analysisEpoch: 0, viewportKey: 0, running: true, damage: noDamage, mutedBells: noMutedBells, ...history.availability,
    replace, endMove,
    select: (selectedId) => set({ selectedId, selectedWireId: null }),
    selectWire: (selectedWireId) => set({ selectedWireId, selectedId: null }),
    setRunning: (running) => set({ running }),
    /** 静音沿用运行状态的写入口，不进入文档历史。 */
    toggleBellMuted: (id) => {
      const mutedBells = new Set(get().mutedBells);
      if (mutedBells.has(id)) mutedBells.delete(id); else mutedBells.add(id);
      set({ mutedBells });
    },
    burnParts: (damage) => set((state) => ({ damage: new Map([...state.damage, ...damage]) })),
    repairPart: (id) => {
      const current = get().damage;
      if (!current.has(id)) return;
      const damage = new Map(current);
      damage.delete(id);
      set({ damage });
    },
    retry: () => set((state) => ({ analysisEpoch: state.analysisEpoch + 1, running: true })),
    setMode: (mode) => {
      const project = get().project;
      if ((project.mode ?? 'dc') !== mode) commit({ ...project, mode });
    },
    clear: () => replace({ version: DOCUMENT_VERSION, mode: get().project.mode, circuit: { parts: [], wires: [] }, positions: {} }),
    beginMove: () => { beforeMove ??= get().project; },
    move: (id, position) => {
      const project = get().project;
      const prev = project.positions[id];
      if (!prev || (prev.x === position.x && prev.y === position.y)) return;
      const next = { ...project, positions: { ...project.positions, [id]: position } };
      if (beforeMove) set({ project: next });
      else commit(next);
    },
    add: (type, position) => {
      const project = appendPart(get().project, type, position);
      commit(project);
      get().select(project.circuit.parts.at(-1)!.id);
    },
    connect: (from, to) => commit(appendWire(get().project, from, to)),
    replugMeter: (id, target) => commit(replugMeter(get().project, id, target)),
    setWireLayout: (wireGuides) => {
      const project = get().project;
      if (project.wireGuides !== wireGuides) commit({ ...project, wireGuides });
    },
    setWireColor: (id, color) => {
      const project = get().project;
      if (!project.circuit.wires.some((wire) => wire.id === id) || getWireColor(project.wireColors, id) === color) return;
      const wireColors = { ...project.wireColors, [id]: color };
      if (color === DEFAULT_WIRE_COLOR) delete wireColors[id];
      commit({ ...project, wireColors: Object.keys(wireColors).length ? wireColors : undefined });
    },
    resetWire: (id) => {
      const project = get().project;
      const manual = project.wireGuides !== undefined && Object.hasOwn(project.wireGuides, id);
      const colored = project.wireColors !== undefined && Object.hasOwn(project.wireColors, id);
      if (!manual && !colored) return;
      let wireGuides = project.wireGuides;
      let wireColors = project.wireColors;
      if (manual) {
        const remaining = { ...wireGuides };
        delete remaining[id];
        wireGuides = Object.keys(remaining).length ? remaining : undefined;
      }
      if (colored) {
        const remaining = { ...wireColors };
        delete remaining[id];
        wireColors = Object.keys(remaining).length ? remaining : undefined;
      }
      commit({ ...project, wireGuides, wireColors });
    },
    setParameter: (id, field, value) => {
      const project = get().project;
      const part = project.circuit.parts.find((p) => p.id === id);
      if (!part || part.parameters[field] === value) return;
      const control = getPart(part.type).parameters.find((parameter) => parameter.id === field);
      replaceParameters(project, part, { ...part.parameters, [field]: value }, control?.liveControl);
    },
    resetPartParameters: (id) => {
      const project = get().project;
      const part = project.circuit.parts.find((item) => item.id === id);
      if (!part) return;
      const changed = getPart(part.type).parameters.filter((field) => part.parameters[field.id] !== field.initial);
      if (!changed.length) return;
      const { parameters } = createPart(part.type, id);
      replaceParameters(project, part, parameters, changed.every((field) => field.liveControl));
    },
    rotateSelection: () => {
      const { project, selectedId } = get();
      if (selectedId === null) return;
      const angle = quarterTurns[project.rotations?.[selectedId] ?? 0];
      commit({ ...project, rotations: { ...project.rotations, [selectedId]: angle } });
    },
    removeSelection: () => {
      const { project, selectedId, selectedWireId } = get();
      if (selectedId !== null) { commit(removePart(project, selectedId)); return; }
      if (selectedWireId === null) return;
      const wires = project.circuit.wires.filter((w) => w.id !== selectedWireId);
      commit({ ...project, circuit: { ...project.circuit, wires }, ...remainingWireSettings(project, wires) });
    },
    copySelection: () => {
      const { project, selectedId } = get();
      const snapshot = readPartClipboard(project, selectedId);
      if (snapshot) clipboard = snapshot;
    },
    cutSelection: () => {
      const state = get();
      if (state.selectedId === null) return;
      state.copySelection();
      state.removeSelection();
    },
    pasteSelection: () => paste(clipboard),
    duplicateSelection: () => {
      const { project, selectedId } = get();
      paste(readPartClipboard(project, selectedId));
    },
    arrange: () => {
      const project = get().project;
      if (project.circuit.parts.length) commit({ ...project, positions: arrangeCircuit(project), wireGuides: undefined }, { fit: true });
    },
    undo: () => { endMove(); const prior = history.undo(get().project); if (prior) apply(prior.project, { newExperiment: prior.replacesProject }); },
    redo: () => { endMove(); const next = history.redo(get().project); if (next) apply(next.project, { newExperiment: next.replacesProject }); },
  };
});

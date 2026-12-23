import type { CircuitDocument } from '../circuit/document';

const historyLimit = 64;

/** 跨越项目替换的撤销或重做同样开启独立实验。 */
interface HistoryEntry {
  /** 对应方向要恢复的项目。 */
  project: CircuitDocument;
  /** 这一操作是否替换了整个实验。 */
  replacesProject: boolean;
}

/** 历史只持有不可变的文档引用；视口、求解结果和电子动画不进入历史。 */
export class ProjectHistory {
  private past: HistoryEntry[] = [];
  private future: HistoryEntry[] = [];

  /** 只向界面暴露两个可用状态，不订阅快照内容。 */
  get availability() {
    return { canUndo: this.past.length > 0, canRedo: this.future.length > 0 };
  }

  /** 保存编辑前的文档，新的分支会清空重做栈。 */
  record(before: CircuitDocument, replacesProject = false) {
    this.past.push({ project: before, replacesProject });
    if (this.past.length > historyLimit) this.past.shift();
    this.future.length = 0;
  }

  /** 取回上次编辑前的文档，允许重做本次变更。 */
  undo(current: CircuitDocument) {
    const previous = this.past.pop();
    if (previous) this.future.push({ project: current, replacesProject: previous.replacesProject });
    return previous;
  }

  /** 恢复上次撤销的文档。 */
  redo(current: CircuitDocument) {
    const next = this.future.pop();
    if (next) this.past.push({ project: current, replacesProject: next.replacesProject });
    return next;
  }
}

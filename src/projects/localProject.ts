import type { CircuitDocument } from '../circuit/document';
import { parseProjectText } from './parseProject';

export { parseProject } from './parseProject';

const storageKey = 'circuitlab.project';

/** 保存一份浏览器本地草稿；容量或访问错误由界面反馈。 */
export function saveProject(project: CircuitDocument): void {
  localStorage.setItem(storageKey, JSON.stringify(project));
}

/** 本地文件可能来自老版本或手工修改，始终重新校验。 */
export function loadProject(): CircuitDocument {
  const raw = localStorage.getItem(storageKey);
  if (raw === null) throw new Error('此浏览器还没有保存的电路');
  return parseProjectText(raw);
}

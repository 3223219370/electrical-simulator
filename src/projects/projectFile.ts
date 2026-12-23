import type { CircuitDocument } from '../circuit/document';

/** 下载可再次导入的 V1 文档；下载交给浏览器后释放临时链接。 */
export function exportProjectFile(project: CircuitDocument): void {
  const text = JSON.stringify(project, null, 2);
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  try {
    link.href = url;
    link.download = `CircuitLab-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

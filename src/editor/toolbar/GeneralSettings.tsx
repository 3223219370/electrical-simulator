import { Settings } from 'lucide-react';
import { useLayoutEffect, useState } from 'react';
import { ToolbarDialog } from './ToolbarDialog';

const fontSizes = [14, 16, 18, 20] as const;
const defaultFontSize = 16;
const storageKey = 'circuitlab.font-size';
const cssProperty = '--workbench-font-size';

/** 与下拉选项一致，防止旧的或损坏的存储值写入全局样式。 */
type FontSize = (typeof fontSizes)[number];

/** 校验本机记录和控件传来的值，只接受支持的字号。 */
function isFontSize(value: number): value is FontSize {
  return fontSizes.some((size) => size === value);
}

/** 字号只属于当前浏览器，不随项目文件保存。 */
function readFontSize(): FontSize | undefined {
  const value = Number(localStorage.getItem(storageKey));
  return isFontSize(value) ? value : undefined;
}

/** 管理通用显示设置。抽屉关闭后保留应用字号，整个工作台卸载时清理根节点样式。 */
export function GeneralSettings() {
  const [open, setOpen] = useState(false);
  const [preference, setPreference] = useState(() => {
    try {
      return { fontSize: readFontSize(), message: '' };
    } catch {
      return { fontSize: undefined, message: '浏览器无法读取已保存的字号，当前使用默认值。' };
    }
  });

  useLayoutEffect(() => {
    if (preference.fontSize === undefined) return;
    const { style } = document.documentElement;
    style.setProperty(cssProperty, `${preference.fontSize}px`);
    return () => { style.removeProperty(cssProperty); };
  }, [preference.fontSize]);

  /** 先让字号生效；保存失败时提示当前更改仅在本次打开期间有效。 */
  function changeFontSize(value: string) {
    const fontSize = Number(value);
    if (!isFontSize(fontSize)) return;
    try {
      localStorage.setItem(storageKey, String(fontSize));
      setPreference({ fontSize, message: '' });
    } catch {
      setPreference({ fontSize, message: '字号已应用，但浏览器未能保存，下次打开时可能恢复。' });
    }
  }

  return <>
    <button type="button" className="cl-action" onClick={() => setOpen(true)}><Settings />设置</button>
    {open && <ToolbarDialog variant="drawer" title="设置" description="调整当前浏览器中的工作台显示。"
      onDismiss={() => setOpen(false)}>
      <section className="cl-general-settings">
        <h3>通用</h3>
        <label className="cl-setting-row">
          <span>字体大小</span>
          <select value={preference.fontSize ?? defaultFontSize} onChange={(event) => changeFontSize(event.target.value)}>
            {fontSizes.map((size) => <option value={size} key={size}>{size} px{size === defaultFontSize ? '（默认）' : ''}</option>)}
          </select>
        </label>
        {preference.message && <p className="cl-file-error">{preference.message}</p>}
      </section>
    </ToolbarDialog>}
  </>;
}

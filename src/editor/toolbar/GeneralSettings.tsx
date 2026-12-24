import { Settings } from 'lucide-react';
import { useLayoutEffect, useState } from 'react';
import { ToolbarDialog } from './ToolbarDialog';

const fontSizes = [12, 14, 16, 18, 20] as const;
const defaultFontSize = 16;
const storageKey = 'circuitlab.font-size';
const cssProperty = '--workbench-font-size';
const defaultElectronColor = '#148cbd';
const electronStorageKey = 'circuitlab.electron-color';
const electronCssProperty = '--circuit-electron';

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

/** 只读取原生取色器支持的六位十六进制颜色，缺失或损坏时沿用默认蓝色。 */
function readElectronColor(): string {
  const value = localStorage.getItem(electronStorageKey);
  return value && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : defaultElectronColor;
}

/** 管理浏览器级显示设置；抽屉关闭后继续生效，整个工作台卸载时清理根节点样式。 */
export function GeneralSettings() {
  const [open, setOpen] = useState(false);
  const [preference, setPreference] = useState(() => {
    try {
      return { fontSize: readFontSize(), message: '' };
    } catch {
      return { fontSize: undefined, message: '浏览器无法读取已保存的字号，当前使用默认值。' };
    }
  });
  const [electronPreference, setElectronPreference] = useState(() => {
    try {
      return { color: readElectronColor(), message: '' };
    } catch {
      return { color: defaultElectronColor, message: '浏览器无法读取已保存的电子颜色，当前使用默认值。' };
    }
  });

  useLayoutEffect(() => {
    if (preference.fontSize === undefined) return;
    const { style } = document.documentElement;
    style.setProperty(cssProperty, `${preference.fontSize}px`);
    return () => { style.removeProperty(cssProperty); };
  }, [preference.fontSize]);

  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty(electronCssProperty, electronPreference.color);
    return () => { style.removeProperty(electronCssProperty); };
  }, [electronPreference.color]);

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

  /** 原生取色器保证颜色格式；保存失败仍应用到电子和图例，并保留错误提示。 */
  function changeElectronColor(color: string) {
    try {
      localStorage.setItem(electronStorageKey, color);
      setElectronPreference({ color, message: '' });
    } catch {
      setElectronPreference({ color, message: '电子颜色已应用，但浏览器未能保存，下次打开时可能恢复。' });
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
        <label className="cl-setting-row">
          <span>电子颜色</span>
          <input type="color" title="设置电子颜色" value={electronPreference.color}
            onChange={(event) => changeElectronColor(event.currentTarget.value)} />
        </label>
        {preference.message && <p className="cl-file-error">{preference.message}</p>}
        {electronPreference.message && <p className="cl-file-error">{electronPreference.message}</p>}
      </section>
    </ToolbarDialog>}
  </>;
}

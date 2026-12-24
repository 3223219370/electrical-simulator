import type { PartInstance } from '../../circuit/document';
import { Jack, MeterFunction as F, needsWaveform, redJack } from '../../parts/multimeter/dial';
import { meterPins } from '../../parts/multimeter/model';
import { movableRed, redInputs } from '../../parts/multimeter/probes';
import { useEditor } from '../store';
import { useMeter } from './useMeter';

/** 各档的接法只在相应档位呈现。 */
function instructions(fn: F): string {
  switch (fn) {
    case F.Ncv: return '不接表笔，将机身顶部 NCV 标记移到导线旁（42 画布像素内）。感应的是相对仿真参考点的交流电位，不计算空间电场。';
    case F.Live: return '只接 VΩ 红表笔，COM 留空。相对仿真零点的交流电位达到 12 V 时指示；50 V 起为强指示。';
    case F.Gain: return '从元件库添加“三极管 NPN / PNP”，将 E、B、C 分别接到表顶同名端子，并选择对应管型。';
    case F.Diode: return '断开外部电源，红表笔接阳极、黑表笔接阴极。显示正向压降，反接或开路显示 OL。';
    case F.Continuity: return '断电后跨接两点；电阻不超过 50 Ω 时指示灯和蜂鸣器动作。';
    case F.Ohm: case F.Cap: return '先断开电源、放电，再把两支表笔接到待测器件两端。';
    case F.Idc: case F.Iac: return '断开被测支路并将表笔串入。mA 与 20A 孔均有独立分流支路，不可跨接电源。';
    case F.Off: return '转动旋钮开机；15 分钟未操作自动关机。';
    default: return '黑表笔接 COM，红表笔接 VΩ，并联到待测两点。';
  }
}
/** 检查器与机身使用同一读数，可直接迁移红表笔而不重画另一端。 */
export function MeterReadings({ part }: { /** 正在检查的万用表实例。 */ part: PartInstance }) {
  const { stop, display, leads, transient } = useMeter(part);
  const movable = movableRed(leads), target = redJack(stop);
  return <>
    <dl className="meter-grid instrument-reading"><div className="meter"><dt>{stop.fn} · {stop.label === stop.fn ? '仪表读数' : stop.label}</dt>
      <dd>{display.text || '关机'} {display.unit}</dd></div></dl>
    <p className="part-state">{display.note}</p><p className="small-note">{instructions(stop.fn)}</p>
    {needsWaveform(stop.fn) && !transient && <button type="button" className="part-action" onClick={() => useEditor.getState().setMode('transient')}>切换到 AC / 时域</button>}
    {stop.fn !== F.Gain && stop.fn !== F.Ncv && stop.fn !== F.Off && <div className="parameter">
      <label>红表笔插孔<select className="parameter-choice" value={movable ?? ''} disabled={!movable}
        onChange={(e) => useEditor.getState().replugMeter(part.id, e.target.value)}>
        {!movable && <option value="">{redInputs.some((pin) => leads.has(pin)) ? '请手动调整多根接线' : '从机身插孔拖线'}</option>}
        {meterPins.filter((p) => redInputs.includes(p.id)).map((pin) => <option key={pin.id} value={pin.id}>{pin.label}</option>)}
      </select></label>
      <small>当前档红表笔：{meterPins.find((p) => p.id === target)?.label}；{stop.fn === F.Live ? '黑表笔拔下' : '黑表笔：COM'}。</small>
    </div>}
    {stop.fn === F.Gain && leads.has(Jack.Sense) && <p className="small-note">hFE 通过机顶测试座测量，不使用表笔输入。</p>}
  </>;
}

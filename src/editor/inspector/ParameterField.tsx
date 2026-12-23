import { Check } from 'lucide-react';
import { useId, useState } from 'react';
import type { NumberParameter } from '../../parts/definition';
import { engineeringUnit, engineeringUnitOptions } from '../measurements/units';
import { useEditor } from '../store';

/** 一个元件参数的存储值和表单定义。 */
interface ParameterFieldProps {
  /** 目标元件。 */
  partId: string;
  /** 参数标签、基本单位和校验约束。 */
  field: NumberParameter;
  /** 已提交的基本单位值。 */
  value: number;
}

/** 可输入数值与当前展示单位；提交回调只接收基本单位。 */
interface NumericParameterProps extends Omit<ParameterFieldProps, 'partId'> {
  /** 用户上次从下拉选中的倍率。 */
  preferredFactor: number;
  /** 切换显示单位但不提交物理值。 */
  onUnitChange: (factor: number) => void;
  /** 应用校验后的数值。 */
  onApply: (value: number) => void;
}

/** 避免单位变化时把极端数值显示成无穷大或错误的零。 */
function canDisplay(value: number, factor: number): boolean {
  const shown = value / factor;
  return Number.isFinite(shown) && (shown !== 0 || value === 0);
}

/** 统一数值输入和换算结果的显示精度。 */
function displayText(value: number, factor: number): string {
  return String(Number((value / factor).toPrecision(14)));
}

/** 数字草稿跟随已提交的值重新初始化，单位偏好在外层保留。 */
function NumericParameter({ field, value, preferredFactor, onUnitChange, onApply }: NumericParameterProps) {
  const options = engineeringUnitOptions(field.unit).filter(({ factor }) => canDisplay(value, factor));
  const display = options.find(({ factor }) => factor === preferredFactor) ?? engineeringUnit(value, field.unit);
  const initial = displayText(value, display.factor);
  const id = useId();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState('');
  const dirty = draft !== initial;

  /** 回车、确认按钮和离开整个字段共用同一个提交入口。 */
  function apply() {
    if (!dirty) return;
    const input = draft.trim() === '' ? NaN : Number(draft) * display.factor;
    const parsed = field.schema.safeParse(input);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? '请输入有效数值'); return; }
    setError('');
    setDraft(displayText(parsed.data, display.factor));
    if (parsed.data !== value) onApply(parsed.data);
  }

  /** 已提交的值和未提交的草稿都按旧倍率换算，选单位本身不会触发求解。 */
  function changeUnit(raw: string) {
    const next = options.find(({ factor }) => String(factor) === raw);
    if (!next || next.factor === display.factor) return;
    if (draft.trim() === '') {
      onUnitChange(next.factor);
      return;
    }
    const baseValue = dirty ? Number(draft) * display.factor : value;
    if (!canDisplay(baseValue, next.factor)) { setError('当前数值无法用此单位表示'); return; }
    setDraft(displayText(baseValue, next.factor));
    onUnitChange(next.factor);
  }

  return <form className="parameter" onSubmit={(event) => { event.preventDefault(); apply(); }}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) apply(); }} noValidate>
    <label htmlFor={id}>{field.label}</label>
    <div className={error ? 'parameter-input invalid' : 'parameter-input'}>
      <input id={id} type="number" step="any" value={draft} onChange={(event) => { setDraft(event.target.value); setError(''); }}
        onKeyDown={(event) => { if (event.key === 'Escape') { setDraft(initial); setError(''); } }} />
      {options.length > 1
        ? <select className="parameter-unit" title={`${field.label}单位`} value={display.factor} onChange={(event) => changeUnit(event.target.value)}>
          {options.map(({ factor, unit }) => <option value={factor} key={factor}>{unit}</option>)}
        </select>
        : <span className="unit">{display.unit}</span>}
    </div>
    {dirty && <button className="parameter-apply icon-button" title="应用参数" type="submit"
      onMouseDown={(event) => event.preventDefault()}><Check size={15} /></button>}
    {error && <small className="inline-error">{error}</small>}
  </form>;
}

/** 从注册定义生成操作；切换数值单位不会改变开关字段或存档结构。 */
export function ParameterField({ partId, field, value }: ParameterFieldProps) {
  const setParameter = useEditor((s) => s.setParameter);
  const id = useId();
  const [preferredFactor, setPreferredFactor] = useState(() => engineeringUnit(value, field.unit).factor);
  if (field.toggleLabels) return <div className="parameter toggle-field">
    <span>{field.label}</span>
    <button type="button" className={value ? 'switch-control on' : 'switch-control'} onClick={() => setParameter(partId, field.id, value ? 0 : 1)}>
      <span className="switch-track"><i /></span>{field.toggleLabels[value ? 1 : 0]}
    </button>
  </div>;
  if (field.choices) return <div className="parameter">
    <label htmlFor={id}>{field.label}</label>
    <select id={id} className="parameter-choice" value={value}
      onChange={(event) => setParameter(partId, field.id, Number(event.target.value))}>
      {field.choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
    </select>
  </div>;
  return <>
    <NumericParameter key={value} field={field} value={value} preferredFactor={preferredFactor}
      onUnitChange={setPreferredFactor} onApply={(next) => setParameter(partId, field.id, next)} />
    {field.slider && <input className="parameter-slider" type="range" title={field.label} value={value}
      min={field.slider.min} max={field.slider.max} step={field.slider.step}
      onChange={(event) => setParameter(partId, field.id, Number(event.target.value))} />}
  </>;
}

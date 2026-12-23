import { BookOpen, Check, ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { createProjectExample, projectExamples } from '../../projects/example';
import { useEditor } from '../store';
import { ToolbarDialog } from './ToolbarDialog';

/** 列表先展示实验接法及现象，只有确认载入才替换当前项目。 */
export function ExamplePicker() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(projectExamples[0]);
  const group = useId();
  return <>
    <button type="button" className="cl-action" onClick={() => setOpen(true)}>
      <BookOpen /><span>示例</span><ChevronDown className="cl-chevron" />
    </button>
    {open && <ToolbarDialog title="电路示例" description="选择一个接好线的实验，载入后可直接观察或修改。"
      onDismiss={() => setOpen(false)}>
      <div className="cl-example-list">
        {projectExamples.map((example, index) => <label key={example.id} className="cl-example-choice">
          <input type="radio" name={group} checked={selected === example} onChange={() => setSelected(example)} />
          <span className="cl-example-number">{String(index + 1).padStart(2, '0')}</span>
          <span className="cl-choice-copy">
            <strong>{example.name}<small>{example.mode === 'dc' ? 'DC' : '时域'}</small></strong>
            <span>{example.description}</span>
          </span>
          <span className="cl-radio-mark">{selected === example && <Check />}</span>
        </label>)}
      </div>
      <div className="cl-dialog-foot">
        <small>载入将替换当前画布。</small>
        <button type="button" className="cl-secondary" onClick={() => setOpen(false)}>取消</button>
        <button type="button" className="cl-primary" onClick={() => {
          useEditor.getState().replace(createProjectExample(selected));
          setOpen(false);
        }}>载入示例</button>
      </div>
    </ToolbarDialog>}
  </>;
}

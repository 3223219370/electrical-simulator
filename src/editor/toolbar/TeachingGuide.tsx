import { ChevronDown, GraduationCap } from 'lucide-react';
import { useState } from 'react';
import { ToolbarDialog } from './ToolbarDialog';
import { FormulaCard } from './teaching/FormulaCard';
import { formulaGroups } from './teaching/formulas';
import type { FormulaGroup } from './teaching/formulas';
import './teaching/teaching.css';

/** 公式分组仅管理原生折叠展示。 */
interface FormulaSectionProps {
  /** 当前学习主题的公式。 */
  group: FormulaGroup;
  /** 是否在弹窗首次打开时展开。 */
  initiallyOpen: boolean;
}

/** 用原生折叠区域组织公式，标题始终保留在列表中便于查找。 */
function FormulaSection({ group, initiallyOpen }: FormulaSectionProps) {
  return <details className="cl-formula-section" open={initiallyOpen}>
    <summary><span>{group.title}</span><small>{group.lessons.length} 项公式</small><ChevronDown /></summary>
    <div className="cl-formula-list">
      {group.lessons.map((lesson) => <FormulaCard key={lesson.title} lesson={lesson} />)}
    </div>
  </details>;
}

/** 教学入口拥有弹窗开关；内容按需挂载，关闭后复用统一弹窗的资源清理。 */
export function TeachingGuide() {
  const [open, setOpen] = useState(false);
  return <div className="cl-teaching">
    <button type="button" className="cl-action" onClick={() => setOpen(true)}><GraduationCap />教学</button>
    {open && <ToolbarDialog title="电学公式与说明" description="按主题查阅常用公式，结合画布中的电路理解各物理量之间的关系。"
      onDismiss={() => setOpen(false)}>
      <p className="cl-teaching-note">代入前统一单位：电压 V、电流 A、电阻 Ω、时间 s。mA、kΩ 等需先换算；各公式的符号含义见下方说明。</p>
      <div className="cl-teaching-groups">
        {formulaGroups.map((group, index) => <FormulaSection key={group.title} group={group} initiallyOpen={index === 0} />)}
      </div>
    </ToolbarDialog>}
  </div>;
}

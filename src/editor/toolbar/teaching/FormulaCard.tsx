import type { FormulaLesson } from './formulas';

/** 公式卡片只接收教学内容，不依赖编辑器或仿真状态。 */
interface FormulaCardProps {
  /** 要展示的公式及说明。 */
  lesson: FormulaLesson;
}

/** 展示公式、符号单位、白话解释和适用条件。 */
export function FormulaCard({ lesson }: FormulaCardProps) {
  return <article className="cl-formula-card">
    <h3>{lesson.title}</h3>
    <div className="cl-formula-expressions">
      {lesson.expressions.map((expression) => <p key={expression}>{expression}</p>)}
    </div>
    <p className="cl-formula-symbols">{lesson.symbols}</p>
    <p>{lesson.explanation}</p>
    <p className="cl-formula-condition"><strong>适用条件：</strong>{lesson.condition}</p>
  </article>;
}

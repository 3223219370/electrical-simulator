import { ProjectActions } from '../ProjectActions';
import { CanvasActions } from './CanvasActions';
import { ExamplePicker } from './ExamplePicker';
import { GeneralSettings } from './GeneralSettings';
import { SimulationControls } from './SimulationControls';
import { TeachingGuide } from './TeachingGuide';
import './toolbar.css';

/** 工作台顶栏编排产品标识、仿真、项目、画布和教学入口，具体状态由各自所有者管理。 */
export function WorkbenchToolbar() {
  return <header className="cl-toolbar">
    <div className="cl-brand">
      <svg className="cl-brand-mark" viewBox="0 0 36 36" fill="none">
        <rect width="36" height="36" rx="9" fill="currentColor" />
        <g stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 23h7l6-11h7M8 15h5m10 6h5" />
          <circle cx="8" cy="23" r="1.6" /><circle cx="28" cy="12" r="1.6" />
        </g>
      </svg>
      <div className="cl-wordmark"><strong>CircuitLab</strong><span>电路仿真工作台</span></div>
    </div>
    <SimulationControls />
    <div className="cl-project-controls"><ExamplePicker /><ProjectActions /><CanvasActions /><TeachingGuide /><GeneralSettings /></div>
  </header>;
}

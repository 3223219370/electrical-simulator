import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@xyflow/react/dist/style.css';
import { Workbench } from './app/Workbench';
import './app/workbench.css';

const root = document.getElementById('root');
if (!root) throw new Error('缺少工作台挂载节点');
createRoot(root).render(<StrictMode><Workbench /></StrictMode>);

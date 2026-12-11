import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/base.css';
import './styles/choice.css';
import './styles/stage.css';
import './styles/workspace.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');

createRoot(root).render(<App />);

import '@fontsource-variable/inter';
import '@fontsource-variable/outfit';
import '@fontsource-variable/playfair-display';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/montserrat';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/fraunces';
import '@fontsource/bebas-neue';
import '@fontsource/dm-serif-display';
import './styles/stage.css';
import './styles/app.css';
import './styles/quickstart.css';
import { createRoot } from 'react-dom/client';
import { App } from './editor/App';
import { RenderHarness } from './render/RenderHarness';

const isRender = location.hash === '#render';
document.body.classList.add(isRender ? 'render-mode' : 'editor-mode');
createRoot(document.getElementById('root')!).render(isRender ? <RenderHarness /> : <App />);

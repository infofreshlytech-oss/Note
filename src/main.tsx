import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { useAppStore } from './store/useAppStore';
import './index.css';

// Load notes from IndexedDB right away; the app shows a splash until it is ready.
void useAppStore.getState().init();

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root was not found.');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

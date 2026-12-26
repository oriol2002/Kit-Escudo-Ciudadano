import './styles/main.css';
import { mountAppShell } from './ui/shell.ts';

const root = document.getElementById('app');
if (root) {
  mountAppShell(root);
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Silencioso en entornos sin soporte completo de Service Worker
    });
  });
}

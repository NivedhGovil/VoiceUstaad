import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startShopSync } from './store/sync';
import '@fontsource-variable/anek-latin/wght.css';
import '@fontsource-variable/anek-devanagari/wght.css';
import '@fontsource-variable/anek-gujarati/wght.css';
import '@fontsource-variable/anek-kannada/wght.css';
// A second, rounder typeface (Latin and Devanagari), chosen in the menu. Its files load only when used.
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/600.css';
import '@fontsource/mukta/700.css';
import '@fontsource/mukta/800.css';
import './styles/app.css';
import './i18n/locales';
import App from './App';
import { getPrefs, subscribePrefs, TEXT_SCALE } from './store/prefs';

/** Text size and typeface, chosen in the menu, apply to every screen on this device. */
function applyLook(): void {
  const prefs = getPrefs();
  const root = document.documentElement;
  root.style.setProperty('--ui-zoom', String(TEXT_SCALE[prefs.textSize ?? 'normal']));
  root.dataset.font = prefs.font ?? 'anek';
}
applyLook();
subscribePrefs(applyLook);

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Keep the app usable in a kitchen with no signal: cache the shell once loaded.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        // Tell the worker which files this visit loaded, so even the first visit is cached.
        const urls = performance
          .getEntriesByType('resource')
          .map((entry) => entry.name)
          .filter((name) => name.startsWith(window.location.origin));
        registration.active?.postMessage({ type: 'cache', urls });
      })
      .catch(() => {
        /* Offline support is a bonus; the app works without it. */
      });
  });
}

// Real shops are also kept on the app's server, when it offers that.
startShopSync();

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startShopSync } from './store/sync';
import '@fontsource-variable/anek-latin/wght.css';
import '@fontsource-variable/anek-devanagari/wght.css';
import '@fontsource-variable/anek-gujarati/wght.css';
import '@fontsource-variable/anek-kannada/wght.css';
import './styles/app.css';
import './i18n/locales';
import App from './App';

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

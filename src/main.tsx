import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Retire the legacy public/sw.js registration after switching to the generated PWA worker.
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      const scriptUrls = [
        registration.active?.scriptURL,
        registration.waiting?.scriptURL,
        registration.installing?.scriptURL,
      ].filter((value): value is string => Boolean(value));
      if (scriptUrls.some((url) => url.split('?')[0].endsWith('/sw.js'))) {
        void registration.unregister();
      }
    }
  }).catch(() => {
    // Service-worker cleanup is best-effort; application startup must continue.
  });
}

createRoot(document.getElementById('root')!).render(<App />);

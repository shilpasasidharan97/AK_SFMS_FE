import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import AppRouter from './routes/AppRouter';

function App() {
  // Sync browser tab favicon and default title from runtime APP_CONFIG
  useEffect(() => {
    const cfg = window.APP_CONFIG || {};
    const appName = cfg.APP_NAME || 'AK';
    const suiteTitle = cfg.APP_SUITE_TITLE || 'AK Expense Management';
    const faviconPath = cfg.FAVICON_PATH || cfg.LOGO_PATH || '/favicon.png';

    document.title = `${appName} — ${suiteTitle.replace(new RegExp(`^${appName}\\s*`, 'i'), '') || 'Expense Management'}`;

    const iconLink = document.querySelector("link[rel='icon']");
    if (iconLink) {
      iconLink.setAttribute('href', faviconPath);
    }
    const appleLink = document.querySelector("link[rel='apple-touch-icon']");
    if (appleLink) {
      appleLink.setAttribute('href', faviconPath);
    }
  }, []);

  // Open native calendar/month picker when clicking anywhere inside any date or month input
  useEffect(() => {
    const handleDateInputClick = (e) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement &&
        (target.type === 'date' || target.type === 'month') &&
        !target.disabled &&
        typeof target.showPicker === 'function'
      ) {
        try {
          target.showPicker();
        } catch {
          // Safely ignore if picker is already open or blocked
        }
      }
    };

    document.addEventListener('click', handleDateInputClick);
    return () => document.removeEventListener('click', handleDateInputClick);
  }, []);

  return (
    <BrowserRouter>
      <AppRouter />
    </BrowserRouter>
  );
}

export default App;

import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import AppRouter from './routes/AppRouter';
import { OfflineScreen } from './components/OfflineScreen';
import { appConfig } from './utils/appConfig';

function App() {
  // Sync browser tab favicon and default title from .env / runtime APP_CONFIG
  useEffect(() => {
    const appName = appConfig.APP_NAME;
    const suiteTitle = appConfig.APP_SUITE_TITLE;
    const faviconPath = appConfig.FAVICON_PATH;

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
      <OfflineScreen />
    </BrowserRouter>
  );
}

export default App;

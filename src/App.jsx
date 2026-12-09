import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import AppRouter from './routes/AppRouter';

function App() {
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

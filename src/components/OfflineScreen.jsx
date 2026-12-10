import { useEffect, useState } from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { appConfig } from '../utils/appConfig';

export const OfflineScreen = () => {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [serverDown, setServerDown] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => {
      setIsOffline(false);
      setServerDown(false);
    };
    const handleNetworkError = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOffline(true);
      } else {
        setServerDown(true);
      }
    };
    const handleNetworkOk = () => {
      setIsOffline(false);
      setServerDown(false);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    window.addEventListener('ak-network-error', handleNetworkError);
    window.addEventListener('ak-network-ok', handleNetworkOk);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('ak-network-error', handleNetworkError);
      window.removeEventListener('ak-network-ok', handleNetworkOk);
    };
  }, []);

  if (!isOffline && !serverDown) return null;

  const handleRetry = async () => {
    if (isChecking) return;
    setIsChecking(true);
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOffline(true);
        return;
      }
      const apiBase = window.APP_CONFIG?.API_BASE_URL || appConfig.API_BASE_URL;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      await fetch(apiBase, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timeout);
      setIsOffline(false);
      setServerDown(false);
      window.location.reload();
    } catch {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOffline(true);
      } else {
        setServerDown(true);
      }
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed inset-0 z-[9999] bg-[#090d16] flex flex-col items-center justify-center p-6 text-center"
    >
      <div className="w-28 h-28 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mb-6">
        <div className="w-20 h-20 rounded-full bg-[#0f172a] border-2 border-rose-500/70 flex items-center justify-center shadow-2xl">
          <WifiOff className="w-10 h-10 text-rose-400" />
        </div>
      </div>

      <h1 className="text-2xl sm:text-3xl font-bold font-heading text-white tracking-tight">
        Network Connection Lost
      </h1>

      <p className="text-xs sm:text-sm text-gray-400 mt-3 max-w-md leading-relaxed">
        {isOffline
          ? 'No Wi-Fi or internet connection detected. Please check your network and click Retry.'
          : `Unable to connect to the ${appConfig.APP_NAME} server right now. Check your connection and click Retry.`}
      </p>

      <button
        type="button"
        onClick={handleRetry}
        disabled={isChecking}
        className="mt-7 min-w-[200px] py-3 px-7 rounded-full bg-brand-primary hover:bg-green-600 disabled:opacity-60 text-white text-sm font-bold font-heading flex items-center justify-center gap-2.5 shadow-xl transition-colors"
      >
        <RefreshCw className={`w-4 h-4 ${isChecking ? 'animate-spin' : ''}`} />
        <span>{isChecking ? 'Retrying...' : 'Retry'}</span>
      </button>

      <p className="text-[11px] text-gray-500 mt-5">
        This page will restore automatically when your network returns.
      </p>
    </div>
  );
};

export default OfflineScreen;

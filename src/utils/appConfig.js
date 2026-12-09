const runtimeCfg = (typeof window !== 'undefined' && window.APP_CONFIG) || {};

export const appConfig = {
  API_BASE_URL:
    runtimeCfg.API_BASE_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    'http://localhost:8000/api/v1/',
  APP_NAME: runtimeCfg.APP_NAME || import.meta.env.VITE_APP_NAME || 'AK',
  APP_SUITE_TITLE:
    runtimeCfg.APP_SUITE_TITLE ||
    import.meta.env.VITE_APP_SUITE_TITLE ||
    'AK Expense Management',
  APP_VERSION: runtimeCfg.APP_VERSION || import.meta.env.VITE_APP_VERSION || 'v1.0',
  LOGO_PATH: runtimeCfg.LOGO_PATH || import.meta.env.VITE_LOGO_PATH || '/favicon.png',
  FAVICON_PATH:
    runtimeCfg.FAVICON_PATH ||
    import.meta.env.VITE_FAVICON_PATH ||
    runtimeCfg.LOGO_PATH ||
    import.meta.env.VITE_LOGO_PATH ||
    '/favicon.png',
  MAX_RECEIPT_UPLOAD_MB: Number(
    runtimeCfg.MAX_RECEIPT_UPLOAD_MB || import.meta.env.VITE_MAX_RECEIPT_UPLOAD_MB || 5
  ),
};

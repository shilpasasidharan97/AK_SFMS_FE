const ACCESS_KEY = 'sfms_access_token';
const REFRESH_KEY = 'sfms_refresh_token';
const USER_KEY = 'sfms_current_user';

const getActiveStorage = () => {
  if (sessionStorage.getItem(ACCESS_KEY) || sessionStorage.getItem(REFRESH_KEY)) {
    return sessionStorage;
  }
  return localStorage;
};

export const authStorage = {
  getAccessToken: () => sessionStorage.getItem(ACCESS_KEY) || localStorage.getItem(ACCESS_KEY),

  getRefreshToken: () => sessionStorage.getItem(REFRESH_KEY) || localStorage.getItem(REFRESH_KEY),

  getUser: () => {
    const raw = sessionStorage.getItem(USER_KEY) || localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      sessionStorage.removeItem(USER_KEY);
      localStorage.removeItem(USER_KEY);
      return null;
    }
  },

  setSession: (access, refresh, user, rememberMe = false) => {
    authStorage.clearSession();
    const target = rememberMe ? localStorage : sessionStorage;
    target.setItem(ACCESS_KEY, access);
    target.setItem(REFRESH_KEY, refresh);
    target.setItem(USER_KEY, JSON.stringify(user));
  },

  updateTokens: (access, refresh) => {
    const target = getActiveStorage();
    if (access) target.setItem(ACCESS_KEY, access);
    if (refresh) target.setItem(REFRESH_KEY, refresh);
  },

  updateUser: (user) => {
    const target = getActiveStorage();
    target.setItem(USER_KEY, JSON.stringify(user));
  },

  clearSession: () => {
    [localStorage, sessionStorage].forEach((store) => {
      store.removeItem(ACCESS_KEY);
      store.removeItem(REFRESH_KEY);
      store.removeItem(USER_KEY);
    });
  },
};

import axios from 'axios';
import { authStorage } from '../utils/authStorage';
import { appConfig } from '../utils/appConfig';

const getApiBaseUrl = () => {
  return window.APP_CONFIG?.API_BASE_URL || appConfig.API_BASE_URL;
};

const client = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach access token from active storage (localStorage or sessionStorage)
client.interceptors.request.use(
  (config) => {
    const token = authStorage.getAccessToken();
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle token refresh on 401 and broadcast network connectivity
client.interceptors.response.use(
  (response) => {
    window.dispatchEvent(new Event('ak-network-ok'));
    return response;
  },
  async (error) => {
    if (!error.response && error.code !== 'ERR_CANCELED') {
      window.dispatchEvent(new Event('ak-network-error'));
    }
    const originalRequest = error.config;
    const reqUrl = originalRequest?.url || '';
    const isAuthEndpoint = reqUrl.includes('auth/login/') || reqUrl.includes('auth/token/refresh/');

    if (error.response && error.response.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      const refreshToken = authStorage.getRefreshToken();

      if (refreshToken) {
        try {
          const response = await axios.post(`${getApiBaseUrl()}auth/token/refresh/`, {
            refresh: refreshToken,
          });

          if (response.status === 200) {
            const { access, refresh } = response.data;
            authStorage.updateTokens(access, refresh);

            originalRequest.headers['Authorization'] = `Bearer ${access}`;
            return client(originalRequest);
          }
        } catch (refreshError) {
          console.error('Refresh token failed:', refreshError);
          authStorage.clearSession();
          window.location.href = '/login';
        }
      } else {
        authStorage.clearSession();
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default client;

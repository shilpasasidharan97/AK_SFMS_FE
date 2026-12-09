import axios from 'axios';

const getApiBaseUrl = () => {
  return window.APP_CONFIG?.API_BASE_URL || 'http://localhost:8000/api/v1/';
};

const client = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach access token
client.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('sfms_access_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh on 401
client.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    const reqUrl = originalRequest?.url || '';
    const isAuthEndpoint = reqUrl.includes('auth/login/') || reqUrl.includes('auth/token/refresh/');

    // If error is 401 on a protected endpoint and not already retrying
    if (error.response && error.response.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem('sfms_refresh_token');

      if (refreshToken) {
        try {
          // Call refresh token endpoint (use a separate axios request to avoid interceptors)
          const response = await axios.post(`${getApiBaseUrl()}auth/token/refresh/`, {
            refresh: refreshToken,
          });

          if (response.status === 200) {
            const { access, refresh } = response.data;
            localStorage.setItem('sfms_access_token', access);
            if (refresh) {
              localStorage.setItem('sfms_refresh_token', refresh);
            }

            // Retry the original request
            originalRequest.headers['Authorization'] = `Bearer ${access}`;
            return client(originalRequest);
          }
        } catch (refreshError) {
          // Refresh failed - log out user
          console.error('Refresh token failed:', refreshError);
          localStorage.removeItem('sfms_access_token');
          localStorage.removeItem('sfms_refresh_token');
          localStorage.removeItem('sfms_current_user');
          window.location.href = '/login';
        }
      } else {
        // No refresh token available - log out
        localStorage.removeItem('sfms_access_token');
        localStorage.removeItem('sfms_current_user');
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default client;

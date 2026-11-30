import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const reqUrl = err.config?.url || '';
    if (
      err.response?.status === 401 &&
      window.location.pathname !== '/login' &&
      !reqUrl.includes('/auth/me') &&
      !reqUrl.includes('/auth/login')
    ) {
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

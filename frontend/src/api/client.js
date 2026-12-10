import axios from 'axios';

export function getSocketOrigin() {
  const configured = import.meta.env.VITE_SOCKET_URL;
  if (configured && /^https?:\/\//.test(configured)) {
    return configured.replace(/\/api\/?$/, '').replace(/\/$/, '');
  }
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  if (base.startsWith('http://') || base.startsWith('https://')) {
    return base.replace(/\/api\/?$/, '');
  }
  return '/';
}

export function getApiBaseUrl() {
  return (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
}

const api = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
});

export default api;

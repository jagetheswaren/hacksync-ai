import axios from 'axios';
import { handleDemoRequest } from './demoAdapter';

const STORAGE_KEY = 'hacksync_backend_url';

export function getSavedBackendUrl() {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('api');
    if (fromQuery) {
      localStorage.setItem(STORAGE_KEY, fromQuery.replace(/\/$/, ''));
    }
    return localStorage.getItem(STORAGE_KEY) || '';
  }
  return '';
}

export function setSavedBackendUrl(url) {
  if (!url) {
    localStorage.removeItem(STORAGE_KEY);
    api.defaults.baseURL = import.meta.env.VITE_API_URL || '/api';
  } else {
    const clean = url.replace(/\/$/, '');
    localStorage.setItem(STORAGE_KEY, clean);
    api.defaults.baseURL = clean;
  }
}

export function isStaticDemoMode() {
  if (typeof window === 'undefined') return false;
  const isGhPages = window.location.hostname.endsWith('github.io');
  const envUrl = import.meta.env.VITE_API_URL;
  const hasRemoteEnv = Boolean(envUrl && envUrl.startsWith('http'));
  return isGhPages && !hasRemoteEnv && !getSavedBackendUrl();
}

export function getSocketOrigin() {
  const base = (getSavedBackendUrl() || import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  if (base.startsWith('http://') || base.startsWith('https://')) {
    return base.replace(/\/api\/?$/, '');
  }
  return '/';
}

export function getApiBaseUrl() {
  return (getSavedBackendUrl() || import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
}

const initialBase = (getSavedBackendUrl() || import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

const api = axios.create({
  baseURL: initialBase,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  if (isStaticDemoMode()) {
    config.adapter = () => handleDemoRequest(config);
  }
  return config;
});

export default api;

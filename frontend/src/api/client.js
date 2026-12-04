import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const TOKEN_STORAGE_KEY = 'webintentos_auth_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const serverError = error.response?.data?.error;
    const message =
      serverError?.message ||
      error.response?.data?.message ||
      error.message ||
      'Network error while communicating with WebIntentOS server.';

    return Promise.reject({
      status: error.response?.status || 0,
      code: serverError?.code || 'NETWORK_ERROR',
      message,
      recoverable: serverError?.recoverable ?? true,
      details: serverError?.details || null,
      raw: error,
    });
  }
);

export default apiClient;
export { API_BASE_URL };

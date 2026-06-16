import axios, { AxiosError, AxiosResponse } from 'axios';
import { message } from 'antd';

export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data?: T;
  pagination?: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}

const instance = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

instance.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

instance.interceptors.response.use(
  (response: AxiosResponse<ApiResponse>) => {
    const res = response.data;
    if (res.code !== 0) {
      message.error(res.message || '请求失败');
      return Promise.reject(new Error(res.message));
    }
    return response;
  },
  (error: AxiosError<ApiResponse>) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
        window.location.href = '/login';
      }
    }
    const msg = error.response?.data?.message || error.message || '网络错误';
    if (error.response?.status !== 401) {
      message.error(msg);
    }
    return Promise.reject(error);
  }
);

export function get<T = any>(url: string, params?: any): Promise<ApiResponse<T>> {
  return instance.get(url, { params }).then((r) => r.data);
}

export function post<T = any>(url: string, data?: any): Promise<ApiResponse<T>> {
  return instance.post(url, data).then((r) => r.data);
}

export function put<T = any>(url: string, data?: any): Promise<ApiResponse<T>> {
  return instance.put(url, data).then((r) => r.data);
}

export function patch<T = any>(url: string, data?: any): Promise<ApiResponse<T>> {
  return instance.patch(url, data).then((r) => r.data);
}

export function del<T = any>(url: string): Promise<ApiResponse<T>> {
  return instance.delete(url).then((r) => r.data);
}

export default instance;

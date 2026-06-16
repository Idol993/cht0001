import { Response } from 'express';
import { ApiResponse } from '../types';

export function success<T>(res: Response, data?: T, message = '操作成功', pagination?: ApiResponse['pagination']) {
  const response: ApiResponse<T> = { code: 0, message, data };
  if (pagination) response.pagination = pagination;
  return res.status(200).json(response);
}

export function fail(res: Response, message: string, code = 400, statusCode = 400) {
  return res.status(statusCode).json({ code, message });
}

export function notFound(res: Response, message = '资源不存在') {
  return fail(res, message, 404, 404);
}

export function serverError(res: Response, error: unknown, message = '服务器内部错误') {
  console.error('[Server Error]', error);
  return fail(res, message, 500, 500);
}

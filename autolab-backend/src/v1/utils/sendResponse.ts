import type { Response } from "express";

interface SendResponseOptions<T, M = unknown> {
  statusCode?: number;
  message?: string;
  data: T;
  meta?: M;
}

export function sendResponse<T, M = unknown>(
  res: Response,
  options: SendResponseOptions<T, M>
) {
  const { statusCode = 200, message, data, meta } = options;
  res.status(statusCode).json({
    ok: true,
    ...(message ? { message } : {}),
    data,
    ...(meta !== undefined ? { meta } : {}),
  });
}

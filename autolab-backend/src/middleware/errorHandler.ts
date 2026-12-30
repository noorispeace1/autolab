import type { NextFunction, Request, Response } from "express";

interface HttpLikeError extends Error {
  status?: number;
  statusCode?: number;
  code?: string;
  type?: string;
  issues?: Array<{ path?: Array<string | number>; message?: string }>;
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    ok: false,
    code: "NOT_FOUND",
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    timestamp: new Date().toISOString(),
  });
}

export function errorHandler(
  err: HttpLikeError,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  let status = err.status || err.statusCode || 500;
  let code = err.code || "INTERNAL_SERVER_ERROR";
  let message = err.message || "Internal server error";

  // Invalid JSON request body
  if (err instanceof SyntaxError && err.type === "entity.parse.failed") {
    status = 400;
    code = "INVALID_JSON";
    message = "Malformed JSON request payload.";
  }
  // Zod validation errors
  else if (err.name === "ZodError" && Array.isArray(err.issues)) {
    status = 400;
    code = "VALIDATION_ERROR";
    message = err.issues
      .map((i) => `${(i.path || []).join(".")}: ${i.message}`)
      .join("; ");
  }
  // Prisma known request errors
  else if (err.code === "P2002") {
    status = 409;
    code = "DUPLICATE_ENTRY";
    message = "A record with this unique value already exists.";
  } else if (err.code === "P2025") {
    status = 404;
    code = "RECORD_NOT_FOUND";
    message = "The requested record was not found.";
  } else if (err.code === "P2003") {
    status = 400;
    code = "INVALID_REFERENCE";
    message = "Referenced record does not exist.";
  }
  // JWT errors
  else if (err.name === "TokenExpiredError") {
    status = 401;
    code = "TOKEN_EXPIRED";
    message = "Your session token has expired. Please sign in again.";
  } else if (err.name === "JsonWebTokenError") {
    status = 401;
    code = "INVALID_TOKEN";
    message = "Invalid authentication token.";
  }

  console.error(
    `[API Error] ${req.method} ${req.originalUrl} -> ${status} (${code}):`,
    err.message
  );

  res.status(status).json({
    ok: false,
    code,
    message:
      status >= 500 && process.env.NODE_ENV === "production"
        ? "An unexpected server error occurred. Please try again shortly."
        : message,
    timestamp: new Date().toISOString(),
  });
}

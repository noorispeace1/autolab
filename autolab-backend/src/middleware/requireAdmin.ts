import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";

interface DecodedAdminToken {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
}

export interface AdminRequest extends Request {
  adminUser?: DecodedAdminToken;
}

export function requireAdmin(
  req: AdminRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!token) {
    res.status(401).json({
      ok: false,
      code: "UNAUTHORIZED",
      message: "Admin authentication required.",
    });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as DecodedAdminToken;
    const isAdmin =
      decoded.role === "Super Admin" ||
      decoded.email?.trim().toLowerCase() === env.admin.email;

    if (!isAdmin) {
      res.status(403).json({
        ok: false,
        code: "FORBIDDEN",
        message: "Only administrators can perform this action.",
      });
      return;
    }

    req.adminUser = decoded;
    next();
  } catch {
    res.status(401).json({
      ok: false,
      code: "INVALID_TOKEN",
      message: "Invalid or expired admin token. Please sign in again.",
    });
  }
}

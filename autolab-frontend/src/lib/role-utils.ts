import { getStoredAdminToken } from "@/lib/admin-api";
import type { AuthUser } from "@/types/catalog";

const ADMIN_EMAIL = "admin@autolab.com.bd";

/**
 * Determine whether a user or admin session is currently authenticated.
 */
export function isAuthenticatedSession(
  user: AuthUser | null | undefined
): boolean {
  if (user) return true;
  if (typeof window !== "undefined" && Boolean(getStoredAdminToken())) {
    return true;
  }
  return false;
}

/**
 * Determine whether the current session belongs to an administrator.
 * Checks both the authenticated user email and the stored admin JWT token.
 */
export function isAdminSession(user: AuthUser | null | undefined): boolean {
  if (user?.email?.trim().toLowerCase() === ADMIN_EMAIL) {
    return true;
  }
  if (typeof window !== "undefined" && Boolean(getStoredAdminToken())) {
    return true;
  }
  return false;
}

/**
 * Returns the role-appropriate dashboard route:
 * - Signed out / Guest -> /auth/login
 * - Admin -> /admin
 * - Regular User -> /user/dashboard
 */
export function getDashboardHref(user: AuthUser | null | undefined): string {
  if (!isAuthenticatedSession(user)) return "/auth/login";
  return isAdminSession(user) ? "/admin" : "/user/dashboard";
}

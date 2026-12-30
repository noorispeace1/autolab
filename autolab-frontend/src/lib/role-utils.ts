import { getStoredAdminToken } from "@/lib/admin-api";
import type { AuthUser } from "@/types/catalog";

const ADMIN_EMAIL = "admin@autolab.com.bd";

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
 * - Admin -> /admin
 * - Regular User / Guest -> /user/dashboard
 */
export function getDashboardHref(user: AuthUser | null | undefined): string {
  return isAdminSession(user) ? "/admin" : "/user/dashboard";
}

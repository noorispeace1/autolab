import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import {
  readRegisteredUsers,
  setSessionCookie,
  toPublicAuthUser,
  verifyPassword,
} from "@/lib/server-auth";

export async function POST(request: Request) {
  const startedAt = performance.now();
  try {
    const body = await request.json();
    const email = String(body?.email ?? "")
      .trim()
      .toLowerCase();
    const password = String(body?.password ?? "");

    if (!email || !password) {
      metric("auth.login", 1, {
        outcome: "validation_error",
        provider: "credentials",
      });
      return NextResponse.json(
        { ok: false, error: "Please enter both email address and password." },
        { status: 400 }
      );
    }

    // 1. Check Super Admin credentials against Express + Prisma backend first
    const backendBase =
      process.env.NEXT_PUBLIC_ADMIN_API_URL || "http://localhost:5000/api/v1";
    try {
      const adminRes = await fetch(`${backendBase}/auth/admin/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
        cache: "no-store",
      });

      if (adminRes.ok) {
        const adminData = await adminRes.json();
        const adminUser = adminData?.data?.user;
        const adminToken = adminData?.data?.token;
        if (adminUser && adminToken) {
          const publicAdmin = {
            id: String(adminUser.id || "super-admin"),
            name: String(adminUser.name || "Super Admin"),
            email: String(adminUser.email || email),
            role: String(adminUser.role || "Super Admin"),
            provider: "admin" as const,
          };
          await setSessionCookie(publicAdmin);
          metric("auth.login", 1, { outcome: "success", provider: "admin" });
          return NextResponse.json({
            ok: true,
            isAdmin: true,
            adminToken,
            user: publicAdmin,
          });
        }
      }
    } catch {
      // Backend offline — fall through to normal user credential lookup
    }

    const users = await readRegisteredUsers();
    const matched = users.find((u) => u.email.toLowerCase() === email);

    // STRICT CHECK: Unregistered users cannot log in!
    if (!matched) {
      metric("auth.login", 1, {
        outcome: "unregistered",
        provider: "credentials",
      });
      return NextResponse.json(
        {
          ok: false,
          code: "NOT_REGISTERED",
          error:
            "Account not registered! Please create an account first before signing in.",
        },
        { status: 404 }
      );
    }

    if (!matched.passwordHash) {
      metric("auth.login", 1, {
        outcome: "oauth_only",
        provider: "credentials",
      });
      return NextResponse.json(
        {
          ok: false,
          error:
            "This email is registered with Google. Please use 'Continue with Google' below.",
        },
        { status: 400 }
      );
    }

    const isValid = verifyPassword(password, matched.passwordHash);
    if (!isValid) {
      metric("auth.login", 1, {
        outcome: "invalid_password",
        provider: "credentials",
      });
      return NextResponse.json(
        { ok: false, error: "Incorrect password. Please try again." },
        { status: 401 }
      );
    }

    const publicUser = toPublicAuthUser(matched);
    await setSessionCookie(publicUser);

    metric("auth.login", 1, { outcome: "success", provider: "credentials" });
    metric("auth.login.duration_ms", performance.now() - startedAt, {
      outcome: "success",
      provider: "credentials",
    });

    return NextResponse.json({ ok: true, user: publicUser });
  } catch {
    metric("auth.login", 1, { outcome: "error", provider: "credentials" });
    return NextResponse.json(
      { ok: false, error: "Sign in failed. Please try again." },
      { status: 500 }
    );
  }
}

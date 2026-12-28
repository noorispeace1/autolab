import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import {
  hashPassword,
  readRegisteredUsers,
  setSessionCookie,
  toPublicAuthUser,
  writeRegisteredUsers,
  type StoredUserRecord,
} from "@/lib/server-auth";

export async function POST(request: Request) {
  const startedAt = performance.now();
  try {
    const body = await request.json();
    const name = String(body?.name ?? "").trim();
    const email = String(body?.email ?? "")
      .trim()
      .toLowerCase();
    const phone = body?.phone ? String(body.phone).trim() : undefined;
    const password = String(body?.password ?? "");

    if (!name || !email || !email.includes("@")) {
      metric("auth.signup", 1, {
        outcome: "validation_error",
        provider: "credentials",
      });
      return NextResponse.json(
        { ok: false, error: "Please enter a valid full name and email address." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      metric("auth.signup", 1, {
        outcome: "validation_error",
        provider: "credentials",
      });
      return NextResponse.json(
        { ok: false, error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const users = await readRegisteredUsers();
    const existing = users.find((u) => u.email.toLowerCase() === email);

    if (existing) {
      metric("auth.signup", 1, {
        outcome: "already_exists",
        provider: "credentials",
      });
      return NextResponse.json(
        {
          ok: false,
          error: "An account with this email already exists. Please sign in.",
        },
        { status: 409 }
      );
    }

    const newRecord: StoredUserRecord = {
      id: `usr_${crypto.randomUUID()}`,
      name,
      email,
      phone: phone || undefined,
      provider: "credentials",
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    await writeRegisteredUsers([...users, newRecord]);

    const publicUser = toPublicAuthUser(newRecord);
    await setSessionCookie(publicUser);

    metric("auth.signup", 1, { outcome: "success", provider: "credentials" });
    metric("auth.signup.duration_ms", performance.now() - startedAt, {
      outcome: "success",
    });

    return NextResponse.json({ ok: true, user: publicUser }, { status: 201 });
  } catch {
    metric("auth.signup", 1, { outcome: "error", provider: "credentials" });
    return NextResponse.json(
      { ok: false, error: "Registration failed. Please try again." },
      { status: 500 }
    );
  }
}

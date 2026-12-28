import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import {
  OAUTH_STATE_COOKIE_NAME,
  readRegisteredUsers,
  setSessionCookie,
  toPublicAuthUser,
  writeRegisteredUsers,
  type StoredUserRecord,
} from "@/lib/server-auth";

interface GoogleTokenResponse {
  access_token?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleUserInfo {
  sub: string;
  name?: string;
  email?: string;
  email_verified?: boolean;
  picture?: string;
}

export async function GET(request: Request) {
  const startedAt = performance.now();
  const reqUrl = new URL(request.url);
  const code = reqUrl.searchParams.get("code");
  const state = reqUrl.searchParams.get("state");
  const oauthError = reqUrl.searchParams.get("error");

  const redirectWithError = (msg: string) => {
    const loginUrl = new URL("/auth/login", reqUrl.origin);
    loginUrl.searchParams.set("error", msg);
    return NextResponse.redirect(loginUrl);
  };

  if (oauthError) {
    metric("auth.login", 1, { outcome: "oauth_denied", provider: "google" });
    return redirectWithError(
      oauthError === "access_denied"
        ? "Google sign-in was cancelled."
        : `Google OAuth error: ${oauthError}`
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value;
  cookieStore.delete(OAUTH_STATE_COOKIE_NAME);

  if (!code || !state || !expectedState || state !== expectedState) {
    metric("auth.login", 1, { outcome: "invalid_state", provider: "google" });
    return redirectWithError(
      "Invalid or expired Google sign-in session. Please try again."
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    metric("auth.login", 1, { outcome: "missing_config", provider: "google" });
    return redirectWithError("Google OAuth credentials are missing.");
  }

  const redirectUri = `${reqUrl.origin}/api/auth/callback/google`;

  try {
    // 1. Exchange authorization code for access token
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }).toString(),
      cache: "no-store",
    });

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenRes.ok || !tokenData.access_token) {
      metric("auth.login", 1, {
        outcome: "token_exchange_failed",
        provider: "google",
      });
      return redirectWithError(
        tokenData.error_description ||
          "Failed to verify Google authorization code."
      );
    }

    // 2. Fetch verified user profile from Google
    const profileRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
        cache: "no-store",
      }
    );

    if (!profileRes.ok) {
      metric("auth.login", 1, {
        outcome: "userinfo_failed",
        provider: "google",
      });
      return redirectWithError("Could not retrieve Google profile details.");
    }

    const profile = (await profileRes.json()) as GoogleUserInfo;
    const email = profile.email?.trim().toLowerCase();

    if (!email) {
      metric("auth.login", 1, { outcome: "missing_email", provider: "google" });
      return redirectWithError(
        "Your Google account did not return an email address."
      );
    }

    // 3. Upsert registered Google user in persistent user store
    const users = await readRegisteredUsers();
    const existingIdx = users.findIndex(
      (u) => u.email.toLowerCase() === email
    );

    let userRecord: StoredUserRecord;
    if (existingIdx >= 0) {
      userRecord = {
        ...users[existingIdx],
        name: users[existingIdx].name || profile.name || email.split("@")[0],
        avatar: profile.picture || users[existingIdx].avatar,
        googleId: profile.sub,
      };
      const updated = [...users];
      updated[existingIdx] = userRecord;
      await writeRegisteredUsers(updated);
    } else {
      userRecord = {
        id: `usr_${crypto.randomUUID()}`,
        name: profile.name || email.split("@")[0],
        email,
        avatar: profile.picture,
        provider: "google",
        googleId: profile.sub,
        createdAt: new Date().toISOString(),
      };
      await writeRegisteredUsers([...users, userRecord]);
    }

    const publicUser = toPublicAuthUser(userRecord);
    await setSessionCookie(publicUser);

    metric("auth.login", 1, { outcome: "success", provider: "google" });
    metric("auth.login.duration_ms", performance.now() - startedAt, {
      outcome: "success",
      provider: "google",
    });

    return NextResponse.redirect(new URL("/", reqUrl.origin));
  } catch {
    metric("auth.login", 1, { outcome: "error", provider: "google" });
    return redirectWithError("Google authentication failed. Please try again.");
  }
}

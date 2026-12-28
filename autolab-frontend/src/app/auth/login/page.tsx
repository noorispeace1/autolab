import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getSiteSettings } from "@/lib/api";

export const metadata: Metadata = {
  title: "Sign In | AutoLab",
  description: "Sign in to your AutoLab account to manage orders and cart.",
};

export default async function LoginPage() {
  const settings = await getSiteSettings();

  return (
    <AuthShell logoUrl={settings.logoUrl} subtitle="Welcome Back!">
      <LoginForm />
    </AuthShell>
  );
}

import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { getSiteSettings } from "@/lib/api";

export const metadata: Metadata = {
  title: "Create Account | AutoLab",
  description: "Create a new AutoLab account for faster checkout and order tracking.",
};

export default async function RegisterPage() {
  const settings = await getSiteSettings();

  return (
    <AuthShell logoUrl={settings.logoUrl} subtitle="Join Our Community!">
      <RegisterForm />
    </AuthShell>
  );
}

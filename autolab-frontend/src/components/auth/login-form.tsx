"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { useStore } from "@/context/store-context";

function OAuthQueryErrorBanner() {
  const searchParams = useSearchParams();
  const oauthError = searchParams.get("error");
  if (!oauthError) return null;

  return (
    <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-600 flex items-start gap-2">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{oauthError}</span>
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const { loginUser } = useStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isNotRegisteredError, setIsNotRegisteredError] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsNotRegisteredError(false);

    if (!email.trim() || !password) {
      setErrorMsg("Please enter both your email address and password.");
      return;
    }

    setSubmitting(true);
    const res = await loginUser({ email, password });
    setSubmitting(false);

    if (!res.ok) {
      const notReg = res.code === "NOT_REGISTERED";
      setIsNotRegisteredError(notReg);
      setErrorMsg(
        res.error ||
          "Account not registered! Please create an account first before signing in."
      );
      toast.error(
        notReg
          ? "Please register an account first before logging in!"
          : res.error || "Sign in failed"
      );
      return;
    }

    if (res.isAdmin) {
      toast.success(
        "Super Admin verified! Click Dashboard in the navbar for Admin Panel."
      );
      router.push("/");
      return;
    }

    toast.success("Welcome back to AutoLab!");
    router.push("/");
  };

  const handlePasswordReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    toast.success(`Password recovery instructions sent to ${resetEmail}`);
    setForgotOpen(false);
    setResetEmail("");
  };

  return (
    <>
      <div className="mb-6">
        <h2 className="text-xl sm:text-[22px] font-bold text-neutral-900">
          Sign In
        </h2>
        <p className="text-neutral-500 text-sm mt-0.5">Access your account</p>
      </div>

      <Suspense fallback={null}>
        <OAuthQueryErrorBanner />
      </Suspense>

      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg ? (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-600 space-y-1.5">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
            {isNotRegisteredError ? (
              <div className="pl-6">
                <Link
                  href="/auth/register"
                  className="inline-flex items-center font-bold text-[#DC2626] underline hover:text-red-800"
                >
                  Create an account now →
                </Link>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Email Address */}
        <div className="space-y-1.5">
          <label
            htmlFor="login-email"
            className="block text-sm font-medium text-neutral-700"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#DC2626] pointer-events-none" />
            <Input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="abc@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 sm:h-12 pl-10 pr-4 rounded-xl sm:rounded-2xl border-neutral-200 bg-[#EEF4FF]/55 focus:bg-white text-neutral-900 placeholder:text-neutral-400 focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/20 text-base sm:text-sm"
            />
          </div>
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <label
            htmlFor="login-password"
            className="block text-sm font-medium text-neutral-700"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#DC2626] pointer-events-none" />
            <Input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              minLength={6}
              placeholder="•••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 sm:h-12 pl-10 pr-10 rounded-xl sm:rounded-2xl border-neutral-200 bg-[#EEF4FF]/55 focus:bg-white text-neutral-900 placeholder:text-neutral-400 focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/20 text-base sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-[#DC2626] transition cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Forgot Password */}
        <div className="flex justify-end pt-0.5">
          <button
            type="button"
            onClick={() => {
              setResetEmail(email);
              setForgotOpen(true);
            }}
            className="text-xs sm:text-sm font-semibold text-[#DC2626] hover:text-red-700 hover:underline transition cursor-pointer"
          >
            Forgot password?
          </button>
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          disabled={submitting}
          className="w-full h-12 bg-[#C80000] hover:bg-[#AD0000] text-white font-semibold rounded-2xl shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2 text-sm sm:text-base mt-2 cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Signing In...</span>
            </>
          ) : (
            <>
              <Lock className="w-4 h-4" />
              <span>Sign In</span>
            </>
          )}
        </Button>
      </form>

      {/* Google OAuth Button placed right below Sign In */}
      <GoogleAuthButton label="Continue with Google" />

      {/* Bottom Create Account Link */}
      <div className="mt-6 text-center">
        <p className="text-neutral-500 text-sm">
          Don&apos;t have an account?{" "}
          <Link
            href="/auth/register"
            className="text-[#DC2626] hover:text-red-700 font-semibold hover:underline"
          >
            Create Account
          </Link>
        </p>
      </div>

      {/* Forgot Password Dialog */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-sm bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-neutral-900">
              Reset Your Password
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-500">
              Enter your registered email address and we&apos;ll send you a
              password reset link.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePasswordReset} className="space-y-3 pt-1">
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#DC2626]" />
              <Input
                type="email"
                required
                placeholder="abc@gmail.com"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="h-10 pl-9 rounded-xl border-neutral-200 focus-visible:border-[#DC2626]"
              />
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="submit"
                className="w-full bg-[#DC2626] hover:bg-red-700 text-white rounded-xl cursor-pointer"
              >
                Send Reset Link
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

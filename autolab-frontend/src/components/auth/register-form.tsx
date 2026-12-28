"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Lock, Mail, Phone, User } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { useStore } from "@/context/store-context";

export function RegisterForm() {
  const router = useRouter();
  const { registerUser } = useStore();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg("Please enter your full name.");
      return;
    }
    if (!email.trim()) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }

    setSubmitting(true);
    const res = await registerUser({
      name,
      email,
      phone,
      password,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || "Could not create account.");
      toast.error(res.error || "Registration failed");
      return;
    }

    toast.success("Account created! Welcome to AutoLab.");
    router.push("/");
  };

  return (
    <>
      <div className="mb-6">
        <h2 className="text-xl sm:text-[22px] font-bold text-neutral-900">
          Create Account
        </h2>
        <p className="text-neutral-500 text-sm mt-0.5">
          Start your journey with us
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg ? (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-600">
            {errorMsg}
          </div>
        ) : null}

        {/* Full Name */}
        <div className="space-y-1.5">
          <label
            htmlFor="register-name"
            className="block text-sm font-medium text-neutral-700"
          >
            Full Name
          </label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#DC2626] pointer-events-none" />
            <Input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              placeholder="Enter your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 sm:h-12 pl-10 pr-4 rounded-xl sm:rounded-2xl border-neutral-200 bg-white text-neutral-900 placeholder:text-neutral-400 focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/20 text-base sm:text-sm"
            />
          </div>
        </div>

        {/* Email Address */}
        <div className="space-y-1.5">
          <label
            htmlFor="register-email"
            className="block text-sm font-medium text-neutral-700"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#DC2626] pointer-events-none" />
            <Input
              id="register-email"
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

        {/* Phone Number (Optional) */}
        <div className="space-y-1.5">
          <label
            htmlFor="register-phone"
            className="block text-sm font-medium text-neutral-700"
          >
            Phone Number (Optional)
          </label>
          <div className="relative">
            <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#DC2626] pointer-events-none" />
            <Input
              id="register-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="01XXXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-11 sm:h-12 pl-10 pr-4 rounded-xl sm:rounded-2xl border-neutral-200 bg-white text-neutral-900 placeholder:text-neutral-400 focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/20 text-base sm:text-sm"
            />
          </div>
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <label
            htmlFor="register-password"
            className="block text-sm font-medium text-neutral-700"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#DC2626] pointer-events-none" />
            <Input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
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

        {/* Create Account Submit Button */}
        <div className="pt-2">
          <Button
            type="submit"
            disabled={submitting}
            className="w-full h-12 bg-[#DC2626] hover:bg-red-700 text-white font-semibold rounded-2xl shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <>
                <User className="w-4 h-4" />
                <span>Create Account</span>
              </>
            )}
          </Button>
        </div>
      </form>

      {/* Google OAuth Button below Create Account */}
      <GoogleAuthButton label="Sign up with Google" />

      {/* Bottom Sign In Link */}
      <div className="mt-6 text-center">
        <p className="text-neutral-500 text-sm">
          Already have an account?{" "}
          <Link
            href="/auth/login"
            className="text-[#DC2626] hover:text-red-700 font-semibold hover:underline"
          >
            Sign In
          </Link>
        </p>
      </div>
    </>
  );
}

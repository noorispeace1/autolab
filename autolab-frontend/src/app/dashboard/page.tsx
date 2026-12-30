"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageLoader } from "@/components/ui/spinner";
import { useStore } from "@/context/store-context";
import { isAdminSession, isAuthenticatedSession } from "@/lib/role-utils";

export default function RoleDashboardRedirectPage() {
  const router = useRouter();
  const { user, authLoading } = useStore();

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticatedSession(user)) {
      router.replace("/auth/login");
      return;
    }
    router.replace(isAdminSession(user) ? "/admin" : "/user/dashboard");
  }, [authLoading, router, user]);

  return (
    <PageLoader
      fullScreen
      label="আপনার ড্যাশবোর্ডে নেওয়া হচ্ছে..."
      sublabel="অ্যাকাউন্ট রোল যাচাই করা হচ্ছে"
    />
  );
}

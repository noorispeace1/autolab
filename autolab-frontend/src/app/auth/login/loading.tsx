import React from "react";
import { PageLoader } from "@/components/ui/spinner";

export default function LoginLoading() {
  return (
    <PageLoader
      fullScreen
      label="সাইন ইন পেজ লোড হচ্ছে..."
      sublabel="AutoLab অ্যাকাউন্ট পোর্টাল"
    />
  );
}

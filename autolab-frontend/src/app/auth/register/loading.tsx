import React from "react";
import { PageLoader } from "@/components/ui/spinner";

export default function RegisterLoading() {
  return (
    <PageLoader
      fullScreen
      label="রেজিস্ট্রেশন পেজ লোড হচ্ছে..."
      sublabel="নতুন AutoLab অ্যাকাউন্ট তৈরি করুন"
    />
  );
}

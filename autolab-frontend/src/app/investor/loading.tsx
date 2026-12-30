import React from "react";
import { PageLoader } from "@/components/ui/spinner";

export default function InvestorLoading() {
  return (
    <PageLoader
      fullScreen
      label="ইনভেস্টর ফর্ম লোড হচ্ছে..."
      sublabel="AutoLab Investor Program"
    />
  );
}

import React from "react";
import { PageLoader } from "@/components/ui/spinner";

export default function UserDashboardLoading() {
  return (
    <PageLoader
      fullScreen
      label="আপনার ড্যাশবোর্ড লোড হচ্ছে..."
      sublabel="ক্রয় তালিকা ও অর্ডার ট্র্যাকিং প্রস্তুত হচ্ছে"
    />
  );
}

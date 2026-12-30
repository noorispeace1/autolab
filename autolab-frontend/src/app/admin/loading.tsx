import React from "react";
import { PageLoader } from "@/components/ui/spinner";

export default function AdminLoading() {
  return (
    <PageLoader
      fullScreen
      label="অ্যাডমিন ড্যাশবোর্ড লোড হচ্ছে..."
      sublabel="সেলস, স্টক ও ডিলারশিপ ডেটা প্রস্তুত হচ্ছে"
    />
  );
}

import React from "react";
import { PageLoader } from "@/components/ui/spinner";

export default function HomeLoading() {
  return (
    <PageLoader
      fullScreen
      label="AutoLab স্টোর লোড হচ্ছে..."
      sublabel="জেনুইন বাইক স্পেয়ার পার্টস ও এক্সেসরিজ"
    />
  );
}

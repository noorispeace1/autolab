import React from "react";
import { UserDashboard } from "@/components/user/user-dashboard";

export const metadata = {
  title: "My Dashboard | AutoLab",
  description: "View your AutoLab purchases, order tracking, bag, and profile.",
};

export default function UserDashboardPage() {
  return <UserDashboard />;
}

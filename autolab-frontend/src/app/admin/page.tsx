import type { Metadata } from "next";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { getSiteSettings } from "@/lib/api";

export const metadata: Metadata = {
  title: "Admin Dashboard | AutoLab Management Portal",
  description:
    "AutoLab Business Intelligence, Sales, Purchases, POS, Dealership & Inventory Portal.",
};

export default async function AdminPage() {
  const settings = await getSiteSettings();
  return <AdminDashboard logoUrl={settings.logoUrl} />;
}

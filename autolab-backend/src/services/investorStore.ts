import { randomUUID } from "node:crypto";

export type InvestorStatus = "PENDING" | "APPROVED" | "BANNED" | "REJECTED";
export type InvestorPlan = "STARTER" | "GROWTH" | "STRATEGIC";

export interface InvestorApplication {
  _id: string;
  referenceNo: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  investmentAmount: number;
  plan: InvestorPlan;
  organization: string;
  nidNumber: string;
  message: string;
  status: InvestorStatus;
  adminNote: string;
  reviewedBy: string;
  reviewedAt: string | null;
  createdAt: string;
}

const mem = {
  seq: 1001,
  applications: [] as InvestorApplication[],
};

export function createInvestorApplication(input: {
  fullName: string;
  phone: string;
  email: string;
  city: string;
  investmentAmount: number;
  plan?: InvestorPlan;
  organization?: string;
  nidNumber?: string;
  message: string;
}) {
  const validPlans: InvestorPlan[] = ["STARTER", "GROWTH", "STRATEGIC"];
  const plan: InvestorPlan = validPlans.includes(input.plan as InvestorPlan)
    ? (input.plan as InvestorPlan)
    : "STARTER";

  const entry: InvestorApplication = {
    _id: `inv-${randomUUID().slice(0, 8)}`,
    referenceNo: `INV-${mem.seq++}`,
    fullName: String(input.fullName || "").trim(),
    phone: String(input.phone || "").trim(),
    email: String(input.email || "").trim().toLowerCase(),
    city: String(input.city || "").trim(),
    investmentAmount: Math.max(0, Math.round(Number(input.investmentAmount || 0))),
    plan,
    organization: String(input.organization || "").trim(),
    nidNumber: String(input.nidNumber || "").trim(),
    message: String(input.message || "").trim(),
    status: "PENDING",
    adminNote: "",
    reviewedBy: "",
    reviewedAt: null,
    createdAt: new Date().toISOString(),
  };

  mem.applications.unshift(entry);
  return entry;
}

export function listInvestorApplications(filters?: {
  status?: string;
  q?: string;
}) {
  const status = (filters?.status || "ALL").toUpperCase();
  const q = filters?.q?.trim().toLowerCase() || "";

  const filtered = mem.applications.filter((a) => {
    if (status !== "ALL" && a.status !== status) return false;
    if (q) {
      return (
        a.referenceNo.toLowerCase().includes(q) ||
        a.fullName.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.organization.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return {
    summary: {
      total: mem.applications.length,
      pending: mem.applications.filter((a) => a.status === "PENDING").length,
      approved: mem.applications.filter((a) => a.status === "APPROVED").length,
      banned: mem.applications.filter((a) => a.status === "BANNED").length,
      rejected: mem.applications.filter((a) => a.status === "REJECTED").length,
      totalCommitted: mem.applications
        .filter((a) => a.status === "APPROVED")
        .reduce((sum, a) => sum + a.investmentAmount, 0),
    },
    applications: filtered,
  };
}

export function getInvestorApplicationById(id: string) {
  return mem.applications.find((a) => a._id === id) || null;
}

export function updateInvestorApplicationStatus(
  id: string,
  status: InvestorStatus,
  reviewedBy = "Super Admin",
  adminNote?: string
) {
  const valid: InvestorStatus[] = ["PENDING", "APPROVED", "BANNED", "REJECTED"];
  if (!valid.includes(status)) return null;
  const app = mem.applications.find((a) => a._id === id);
  if (!app) return null;

  app.status = status;
  app.reviewedBy = reviewedBy;
  app.reviewedAt = new Date().toISOString();
  if (typeof adminNote === "string") {
    app.adminNote = adminNote.trim();
  }
  return app;
}

export function deleteInvestorApplication(id: string) {
  const idx = mem.applications.findIndex((a) => a._id === id);
  if (idx === -1) return false;
  mem.applications.splice(idx, 1);
  return true;
}

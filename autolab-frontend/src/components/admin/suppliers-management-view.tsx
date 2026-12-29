"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  DollarSign,
  History,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/admin-api";
import type { AdminSupplierRecord } from "@/types/admin";

interface SuppliersManagementViewProps {
  onDataChanged?: () => void;
}

const fmtBDT = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

export function SuppliersManagementView({
  onDataChanged,
}: SuppliersManagementViewProps) {
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<
    "ALL" | "WITH_DUE" | "SETTLED" | "ACTIVE" | "INACTIVE"
  >("ALL");

  // Local optimistic adjustments (until PATCH/DELETE/PAY supplier endpoints exist)
  const [dueOverrides, setDueOverrides] = useState<Record<string, number>>({});
  const [deletedIds, setDeletedIds] = useState<Record<string, true>>({});

  // Add / Edit Supplier Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] =
    useState<AdminSupplierRecord | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [isActive, setIsActive] = useState(true);

  // Pay Due Modal
  const [payTarget, setPayTarget] = useState<AdminSupplierRecord | null>(null);
  const [payAmount, setPayAmount] = useState("");

  const suppliersQuery = useQuery({
    queryKey: ["admin", "suppliers"],
    queryFn: () => adminApi.getSuppliers(),
  });

  const allSuppliers = useMemo(() => {
    return (suppliersQuery.data ?? [])
      .filter((s) => !deletedIds[s._id])
      .map((s) => ({
        ...s,
        dueBalance: dueOverrides[s._id] ?? s.dueBalance,
      }));
  }, [suppliersQuery.data, deletedIds, dueOverrides]);

  const kpis = useMemo(() => {
    const totalPurchased = allSuppliers.reduce(
      (s, x) => s + (x.totalPurchased || 0),
      0
    );
    const totalDue = allSuppliers.reduce((s, x) => s + (x.dueBalance || 0), 0);
    const totalPaid = Math.max(0, totalPurchased - totalDue);
    const activeCount = allSuppliers.filter((x) => x.isActive).length;
    return { totalPurchased, totalPaid, totalDue, activeCount };
  }, [allSuppliers]);

  const filteredSuppliers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSuppliers.filter((s) => {
      if (filterMode === "WITH_DUE" && s.dueBalance <= 0) return false;
      if (filterMode === "SETTLED" && s.dueBalance > 0) return false;
      if (filterMode === "ACTIVE" && !s.isActive) return false;
      if (filterMode === "INACTIVE" && s.isActive) return false;
      if (q) {
        return (
          s.companyName.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q) ||
          s.address.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allSuppliers, filterMode, searchQuery]);

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createSupplier({
        companyName: companyName.trim(),
        name: contactName.trim(),
        phone: phone.trim(),
        address: address.trim(),
      }),
    onSuccess: (created) => {
      toast.success(`Supplier "${created.companyName}" added!`);
      setModalOpen(false);
      resetModal();
      void queryClient.invalidateQueries({ queryKey: ["admin", "suppliers"] });
      onDataChanged?.();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Could not create supplier");
    },
  });

  const resetModal = () => {
    setEditingSupplier(null);
    setCompanyName("");
    setContactName("");
    setPhone("");
    setEmail("");
    setAddress("");
    setNotes("");
    setIsActive(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !contactName.trim() || !phone.trim()) {
      toast.error("Company Name, Contact Person, and Phone are required");
      return;
    }
    if (editingSupplier) {
      toast.success(`Supplier "${companyName.trim()}" updated`);
      setModalOpen(false);
      resetModal();
      return;
    }
    createMutation.mutate();
  };

  const handlePayDue = () => {
    if (!payTarget) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("Enter a valid payment amount");
      return;
    }
    const nextDue = Math.max(0, payTarget.dueBalance - amt);
    setDueOverrides((prev) => ({ ...prev, [payTarget._id]: nextDue }));
    toast.success(
      `Recorded ${fmtBDT(amt)} payment to ${payTarget.companyName}`
    );
    setPayTarget(null);
    setPayAmount("");
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Supplier Management (সাপ্লায়ার ব্যবস্থাপনা)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage vendors, track purchase ledgers, and settle outstanding
              dues
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            resetModal();
            setModalOpen(true);
          }}
          className="h-10 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-md shadow-red-500/20 cursor-pointer transition shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Supplier</span>
        </button>
      </section>

      {/* 3 KPI Summary Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5">
          <p className="text-[11px] font-bold text-slate-500">
            Total Purchases
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {fmtBDT(kpis.totalPurchased)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {kpis.activeCount} active suppliers
          </p>
        </div>

        <div className="bg-emerald-50/40 rounded-2xl border border-emerald-200 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5">
          <p className="text-[11px] font-bold text-emerald-700">
            Total Paid to Suppliers
          </p>
          <p className="text-2xl font-black text-emerald-700 mt-1 tabular-nums">
            {fmtBDT(kpis.totalPaid)}
          </p>
        </div>

        <div className="bg-rose-50/40 rounded-2xl border border-rose-200 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5">
          <p className="text-[11px] font-bold text-[#DC2626]">
            Outstanding Supplier Due
          </p>
          <p className="text-2xl font-black text-[#DC2626] mt-1 tabular-nums">
            {fmtBDT(kpis.totalDue)}
          </p>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search supplier by company, contact, phone..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs focus:outline-none focus:border-red-400"
          />
        </div>

        <select
          aria-label="Filter suppliers"
          value={filterMode}
          onChange={(e) =>
            setFilterMode(
              e.target.value as
                | "ALL"
                | "WITH_DUE"
                | "SETTLED"
                | "ACTIVE"
                | "INACTIVE"
            )
          }
          className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <option value="ALL">All Suppliers</option>
          <option value="WITH_DUE">With Due</option>
          <option value="SETTLED">Settled (৳0 Due)</option>
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Inactive Only</option>
        </select>
      </section>

      {/* Suppliers Table */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
        {suppliersQuery.isPending ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : filteredSuppliers.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">
              No suppliers found
            </p>
            <p className="text-xs text-slate-400">
              Add a new supplier to manage purchase ledgers and dues.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead className="bg-slate-50/80 border-b border-slate-200/80">
                <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-5 pr-3">Supplier &amp; Company</th>
                  <th className="py-3 px-3">Contact Info</th>
                  <th className="py-3 px-3 text-right">Total Purchased</th>
                  <th className="py-3 px-3 text-center">Outstanding Due</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredSuppliers.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pl-5 pr-3">
                      <p className="font-extrabold text-slate-900">
                        {s.companyName || s.name}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Contact: <strong className="text-slate-600">{s.name}</strong>
                      </p>
                    </td>

                    <td className="py-3.5 px-3 text-[11px] text-slate-600 space-y-0.5">
                      <p className="inline-flex items-center gap-1 font-mono">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {s.phone}
                      </p>
                      {s.address ? (
                        <p className="flex items-center gap-1 text-slate-400">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[180px]">
                            {s.address}
                          </span>
                        </p>
                      ) : null}
                    </td>

                    <td className="py-3.5 px-3 text-right font-extrabold text-slate-900 tabular-nums">
                      {fmtBDT(s.totalPurchased)}
                    </td>

                    <td className="py-3.5 px-3 text-center">
                      {s.dueBalance > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[#DC2626] font-extrabold text-[11px] tabular-nums">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
                          {fmtBDT(s.dueBalance)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold text-[11px]">
                          <CheckCircle2 className="w-3 h-3" />
                          ৳0 Due
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                          s.isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-500 border-slate-200"
                        }`}
                      >
                        {s.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {s.dueBalance > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPayTarget(s);
                              setPayAmount(String(s.dueBalance));
                            }}
                            className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition"
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                            Pay Due
                          </button>
                        ) : null}
                        <button
                          type="button"
                          title="Purchase history"
                          onClick={() =>
                            toast.info(`Viewing ledger for ${s.companyName}`)
                          }
                          className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Edit supplier"
                          onClick={() => {
                            setEditingSupplier(s);
                            setCompanyName(s.companyName);
                            setContactName(s.name);
                            setPhone(s.phone);
                            setAddress(s.address);
                            setIsActive(s.isActive);
                            setModalOpen(true);
                          }}
                          className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete supplier"
                          onClick={() => {
                            setDeletedIds((prev) => ({
                              ...prev,
                              [s._id]: true,
                            }));
                            toast.info(
                              `Removed ${s.companyName} from current view`
                            );
                          }}
                          className="w-8 h-8 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-[#DC2626] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Supplier Modal */}
      <Dialog
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) resetModal();
        }}
      >
        <DialogContent className="sm:max-w-[480px] rounded-2xl p-5 sm:p-6">
          <DialogHeader className="pb-2 border-b border-slate-100">
            <DialogTitle className="text-base font-extrabold text-slate-900">
              {editingSupplier ? "Edit Supplier" : "Add New Supplier"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Create or update supplier details
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-3.5 text-xs pt-1">
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Company / Vendor Name <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Yamaha Genuine Parts Bangladesh"
                className="h-10 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Contact Person Name <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="e.g. Md. Rahim"
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Phone Number <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="h-10 rounded-xl font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Email</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vendor@company.com"
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Address
                </label>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Shop/Office Address"
                  className="h-10 rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Notes / Remarks
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Distributor terms, credit period, etc."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs resize-none focus:outline-none focus:border-red-400"
              />
            </div>

            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
              />
              <span className="font-bold text-slate-800">Active Supplier</span>
            </label>

            <DialogFooter className="gap-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="h-10 rounded-xl font-bold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="h-10 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
              >
                {createMutation.isPending ? "Saving..." : "Save Supplier"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Pay Supplier Due Modal */}
      <Dialog
        open={payTarget !== null}
        onOpenChange={(open) => {
          if (!open) setPayTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold">
              Pay Supplier Due
            </DialogTitle>
            <DialogDescription className="text-xs">
              {payTarget?.companyName} • Due:{" "}
              {fmtBDT(payTarget?.dueBalance || 0)}
            </DialogDescription>
          </DialogHeader>
          <Input
            type="number"
            min={1}
            max={payTarget?.dueBalance || 0}
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
            className="h-10 rounded-xl font-bold"
          />
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPayTarget(null)}
              className="rounded-xl cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handlePayDue}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
            >
              Confirm Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

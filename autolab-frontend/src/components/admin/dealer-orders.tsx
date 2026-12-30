"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
  FileText,
  MapPin,
  Minus,
  Phone,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  Truck,
  UserCheck,
  X,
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
import { AutoLabSpinner, Spinner } from "@/components/ui/spinner";
import { adminApi } from "@/lib/admin-api";
import type {
  AdminProduct,
  DealerOrderItem,
  DealerOrderRecord,
  DealerOrderStatus,
  SoCollectionStatus,
} from "@/types/admin";

type ProductWithWholesale = AdminProduct & { wholesalePrice?: number };

const fmtTk = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 0,
  })}`;

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const ORDER_STATUS_META: Record<
  DealerOrderStatus,
  { label: string; badge: string }
> = {
  PENDING: {
    label: "পেন্ডিং",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
  },
  CONFIRMED: {
    label: "কনফার্মড",
    badge: "bg-blue-50 text-blue-700 border-blue-200",
  },
  DELIVERED: {
    label: "ডেলিভারড",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  CANCELLED: {
    label: "বাতিল",
    badge: "bg-red-50 text-red-700 border-red-200",
  },
};

const SO_COLLECTION_META: Record<
  SoCollectionStatus,
  { label: string; badge: string }
> = {
  DIRECT: {
    label: "সরাসরি ডিলার",
    badge: "bg-slate-100 text-slate-600 border-slate-200",
  },
  NOT_COLLECTED: {
    label: "কালেকশন হয়নি",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
  },
  COLLECTED: {
    label: "SO নগদ সংগ্রহ",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  SETTLED: {
    label: "সেটেল্ড",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

interface DealerOrdersProps {
  onDataChanged?: () => void;
}

export function DealerOrders({ onDataChanged }: DealerOrdersProps) {
  const qc = useQueryClient();

  // Filter state
  const [search, setSearch] = useState("");
  const [dealerFilter, setDealerFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [collectionFilter, setCollectionFilter] = useState("ALL");

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [viewOrder, setViewOrder] = useState<DealerOrderRecord | null>(null);

  // Create order form state
  const [selectedDealerId, setSelectedDealerId] = useState("");
  const [selectedSoId, setSelectedSoId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [soCollectedCash, setSoCollectedCash] = useState(false);
  const [productQuery, setProductQuery] = useState("");
  const [productDropdownOpen, setProductDropdownOpen] = useState(false);
  const [cartItems, setCartItems] = useState<DealerOrderItem[]>([]);
  const [commissionRate, setCommissionRate] = useState("0");
  const [paidAmount, setPaidAmount] = useState("0");
  const [note, setNote] = useState("");

  // Queries (TanStack Query)
  const ordersQuery = useQuery({
    queryKey: [
      "dealer-orders",
      {
        q: search,
        dealerId: dealerFilter,
        status: statusFilter,
        soCollection: collectionFilter,
      },
    ],
    queryFn: () =>
      adminApi.getDealerOrders({
        q: search.trim() || undefined,
        dealerId: dealerFilter,
        status: statusFilter,
        soCollection: collectionFilter,
      }),
  });

  const dealershipQuery = useQuery({
    queryKey: ["dealership-overview-for-orders"],
    queryFn: () => adminApi.getDealershipOverview({}),
  });

  const productsQuery = useQuery({
    queryKey: ["inventory-products-for-dealer-orders"],
    queryFn: () => adminApi.getProducts("all"),
    enabled: createOpen,
  });

  const orders = ordersQuery.data?.orders ?? [];
  const summary = ordersQuery.data?.summary ?? {
    totalOrders: 0,
    pendingOrders: 0,
    totalCommission: 0,
    totalNetPayable: 0,
  };
  const allDealers = useMemo(
    () => dealershipQuery.data?.allDealers ?? [],
    [dealershipQuery.data?.allDealers]
  );
  const salesOfficers = useMemo(
    () => dealershipQuery.data?.salesOfficers ?? [],
    [dealershipQuery.data?.salesOfficers]
  );

  const inventoryMatches = useMemo(() => {
    const list = (productsQuery.data ?? []) as ProductWithWholesale[];
    const q = productQuery.trim().toLowerCase();
    const filtered = q
      ? list.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q)
        )
      : list;
    return filtered.slice(0, 12);
  }, [productsQuery.data, productQuery]);

  // Derived order summary inside modal
  const subtotal = useMemo(
    () => cartItems.reduce((sum, it) => sum + it.qty * it.unitPrice, 0),
    [cartItems]
  );
  const numericCommission = Math.max(
    0,
    Math.min(100, Number(commissionRate || 0))
  );
  const commissionAmount = Math.round((subtotal * numericCommission) / 100);
  const netPayable = Math.max(0, subtotal - commissionAmount);
  const numericPaid = Math.max(0, Math.min(netPayable, Number(paidAmount || 0)));
  const dueAmount = Math.max(0, netPayable - numericPaid);

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["dealer-orders"] });
    void qc.invalidateQueries({ queryKey: ["dealership-overview"] });
    void qc.invalidateQueries({ queryKey: ["dealership-overview-for-orders"] });
    onDataChanged?.();
  };

  // Mutations
  const createMutation = useMutation({
    mutationFn: adminApi.createDealerOrder,
    onSuccess: (created) => {
      toast.success(`অর্ডার ${created.orderNumber} সফলভাবে তৈরি হয়েছে!`);
      resetCreateForm();
      setCreateOpen(false);
      invalidateAll();
    },
    onError: (err) => {
      toast.error((err as Error).message || "অর্ডার তৈরি করা যায়নি");
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: DealerOrderStatus }) =>
      adminApi.updateDealerOrderStatus(id, status),
    onSuccess: () => {
      toast.success("অর্ডার স্ট্যাটাস আপডেট হয়েছে");
      invalidateAll();
    },
    onError: (err) => {
      toast.error((err as Error).message || "স্ট্যাটাস আপডেট ব্যর্থ হয়েছে");
    },
  });

  const collectionMutation = useMutation({
    mutationFn: ({
      id,
      soCollectionStatus,
    }: {
      id: string;
      soCollectionStatus: SoCollectionStatus;
    }) => adminApi.updateDealerOrderCollection(id, soCollectionStatus),
    onSuccess: () => {
      toast.success("SO কালেকশন স্ট্যাটাস আপডেট হয়েছে");
      invalidateAll();
    },
    onError: (err) => {
      toast.error((err as Error).message || "কালেকশন স্ট্যাটাস আপডেট ব্যর্থ হয়েছে");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteDealerOrder,
    onSuccess: () => {
      toast.success("অর্ডার মুছে ফেলা হয়েছে");
      invalidateAll();
    },
    onError: (err) => {
      toast.error((err as Error).message || "অর্ডার মোছা যায়নি");
    },
  });

  const resetCreateForm = () => {
    setSelectedDealerId("");
    setSelectedSoId("");
    setCustomerName("");
    setCustomerPhone("");
    setSoCollectedCash(false);
    setProductQuery("");
    setProductDropdownOpen(false);
    setCartItems([]);
    setCommissionRate("0");
    setPaidAmount("0");
    setNote("");
  };

  const handleDealerChange = (dealerId: string) => {
    setSelectedDealerId(dealerId);
    const dealer = allDealers.find((d) => d._id === dealerId);
    if (dealer) {
      setCommissionRate(String(dealer.commissionPercent ?? 0));
      setSelectedSoId(dealer.salesOfficerId || "");
    } else {
      setCommissionRate("0");
      setSelectedSoId("");
    }
  };

  const handleAddProduct = (p: ProductWithWholesale) => {
    const wsPrice = Math.round(
      p.wholesalePrice && p.wholesalePrice > 0
        ? p.wholesalePrice
        : p.sellingPrice
    );
    setCartItems((prev) => {
      const existing = prev.find((it) => it.productId === p._id);
      if (existing) {
        return prev.map((it) =>
          it.productId === p._id
            ? { ...it, qty: it.qty + 1, total: (it.qty + 1) * it.unitPrice }
            : it
        );
      }
      return [
        ...prev,
        {
          productId: p._id,
          title: p.title,
          sku: p.sku,
          qty: 1,
          unitPrice: wsPrice,
          total: wsPrice,
        },
      ];
    });
    setProductQuery("");
    setProductDropdownOpen(false);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCartItems((prev) =>
      prev.map((it) => {
        if (it.productId !== productId) return it;
        const nextQty = Math.max(1, it.qty + delta);
        return { ...it, qty: nextQty, total: nextQty * it.unitPrice };
      })
    );
  };

  const handleUpdatePrice = (productId: string, priceVal: string) => {
    const unitPrice = Math.max(0, Number(priceVal || 0));
    setCartItems((prev) =>
      prev.map((it) =>
        it.productId === productId
          ? { ...it, unitPrice, total: Math.round(it.qty * unitPrice) }
          : it
      )
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCartItems((prev) => prev.filter((it) => it.productId !== productId));
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDealerId) {
      toast.error("অনুগ্রহ করে একটি ডিলার সিলেক্ট করুন");
      return;
    }
    if (cartItems.length === 0) {
      toast.error("অনুগ্রহ করে অন্তত একটি পণ্য যোগ করুন");
      return;
    }
    createMutation.mutate({
      dealerId: selectedDealerId,
      salesOfficerId: selectedSoId || null,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      soCollectedCash,
      items: cartItems.map((it) => ({
        productId: it.productId,
        title: it.title,
        sku: it.sku,
        qty: it.qty,
        unitPrice: it.unitPrice,
      })),
      commissionPercent: numericCommission,
      paidAmount: numericPaid,
      note: note.trim(),
    });
  };

  const handleDeleteOrder = (order: DealerOrderRecord) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`অর্ডার ${order.orderNumber} মুছে ফেলতে চান?`)
    ) {
      return;
    }
    deleteMutation.mutate(order._id);
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5 text-[#DC2626]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight leading-snug">
              Dealer Orders (ডিলার ও SO অর্ডারসমূহ)
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              সেলস অফিসার কর্তৃক তৈরি অর্ডার, কাস্টমার কালেকশন, ডিলার কমিশন ও সেটেলমেন্ট চালান
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={() => {
            resetCreateForm();
            setCreateOpen(true);
          }}
          className="bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-xl h-10 px-4 text-xs sm:text-sm font-bold shadow-sm shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          নতুন পাইকারি / SO অর্ডার তৈরি করুন
        </Button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-slate-500">মোট অর্ডার</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {summary.totalOrders} টি
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
            <FileText className="w-4.5 h-4.5 text-slate-600" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-amber-600">
              পেন্ডিং অর্ডার
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {summary.pendingOrders} টি
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center shrink-0">
            <Clock className="w-4.5 h-4.5 text-amber-600" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-purple-600">
              মোট ডিলার কমিশন
            </p>
            <p className="text-2xl font-extrabold text-purple-700 mt-1">
              {fmtTk(summary.totalCommission)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200/80 flex items-center justify-center shrink-0">
            <Sparkles className="w-4.5 h-4.5 text-purple-600" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-emerald-600">
              মোট নিট পাওনা (ADMIN)
            </p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">
              {fmtTk(summary.totalNetPayable)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0">
            <DollarSign className="w-4.5 h-4.5 text-emerald-600" />
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3.5 flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="অর্ডার নম্বর, ডিলার, কাস্টমার বা SO এর নাম..."
            className="pl-9 h-9.5 rounded-xl bg-slate-50/70 border-slate-200 text-xs sm:text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0">
          <select
            value={dealerFilter}
            onChange={(e) => setDealerFilter(e.target.value)}
            aria-label="সকল ডিলার"
            className="h-9.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-red-200 cursor-pointer"
          >
            <option value="ALL">সকল ডিলার</option>
            {allDealers.map((d) => (
              <option key={d._id} value={d._id}>
                {d.shopName}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="সকল স্ট্যাটাস"
            className="h-9.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-red-200 cursor-pointer"
          >
            <option value="ALL">সকল স্ট্যাটাস</option>
            <option value="PENDING">পেন্ডিং (Pending)</option>
            <option value="CONFIRMED">কনফার্মড (Confirmed)</option>
            <option value="DELIVERED">ডেলিভারড (Delivered)</option>
            <option value="CANCELLED">বাতিল (Cancelled)</option>
          </select>

          <select
            value={collectionFilter}
            onChange={(e) => setCollectionFilter(e.target.value)}
            aria-label="SO কালেকশন ফিল্টার"
            className="h-9.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-red-200 cursor-pointer"
          >
            <option value="ALL">SO কালেকশন ফিল্টার</option>
            <option value="COLLECTED">SO নগদ সংগ্রহ</option>
            <option value="NOT_COLLECTED">কালেকশন হয়নি</option>
            <option value="SETTLED">সেটেল্ড</option>
            <option value="DIRECT">সরাসরি ডিলার</option>
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[880px]">
            <thead className="bg-slate-50/90 border-b border-slate-200/70 text-[11px] font-bold text-slate-500">
              <tr>
                <th className="px-4 py-3">অর্ডার # / তারিখ</th>
                <th className="px-4 py-3">ডিলার ও জোন</th>
                <th className="px-4 py-3">SALES OFFICER (SO) ও কাস্টমার</th>
                <th className="px-4 py-3">কমিশন ও প্রদেয় বিল</th>
                <th className="px-4 py-3">SO কালেকশন স্ট্যাটাস</th>
                <th className="px-4 py-3">স্ট্যাটাস</th>
                <th className="px-4 py-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ordersQuery.isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <AutoLabSpinner
                      size="sm"
                      label="অর্ডার লোড হচ্ছে..."
                    />
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-14 text-center text-xs font-medium text-slate-400"
                  >
                    কোনো পাইকারি ডিলার অর্ডার পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const colMeta = SO_COLLECTION_META[order.soCollectionStatus];
                  const stMeta = ORDER_STATUS_META[order.status];
                  return (
                    <tr
                      key={order._id}
                      className="hover:bg-slate-50/70 transition-colors align-top"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-extrabold text-[#DC2626] text-[13px]">
                          {order.orderNumber}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {fmtDate(order.createdAt)}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {order.items.length} টি পণ্য
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-bold text-slate-900">
                          {order.dealerShopName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          স্বত্বাধিকারী: {order.dealerName}
                        </p>
                        <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                          <MapPin className="w-2.5 h-2.5" />
                          Zone: {order.dealerZone}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        {order.salesOfficerName ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50/70 border border-indigo-100 text-indigo-800 text-[11px] font-semibold">
                            <UserCheck className="w-3 h-3 text-indigo-600 shrink-0" />
                            <span>{order.salesOfficerName}</span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium">
                            সরাসরি ডিলার অর্ডার
                          </span>
                        )}
                        {(order.customerName || order.customerPhone) && (
                          <div className="mt-1.5 text-[11px] text-slate-600 space-y-0.5">
                            {order.customerName && (
                              <p className="font-semibold text-slate-800">
                                {order.customerName}
                              </p>
                            )}
                            {order.customerPhone && (
                              <p className="inline-flex items-center gap-1 text-slate-500">
                                <Phone className="w-2.5 h-2.5" />
                                {order.customerPhone}
                              </p>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="text-[11px] text-slate-500">
                          সাবটোটাল:{" "}
                          <span className="font-semibold text-slate-800">
                            {fmtTk(order.subtotal)}
                          </span>
                        </p>
                        <p className="text-[11px] text-purple-700 font-semibold mt-0.5">
                          কমিশন ({order.commissionPercent}%): -
                          {fmtTk(order.commissionAmount)}
                        </p>
                        <p className="text-[12px] font-extrabold text-slate-900 mt-0.5">
                          প্রদেয়: {fmtTk(order.netPayable)}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px] font-bold">
                          <span className="text-emerald-600">
                            জমা: {fmtTk(order.paidAmount)}
                          </span>
                          <span
                            className={
                              order.dueAmount > 0
                                ? "text-[#DC2626]"
                                : "text-slate-400"
                            }
                          >
                            বাকি: {fmtTk(order.dueAmount)}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <select
                          value={order.soCollectionStatus}
                          disabled={collectionMutation.isPending}
                          onChange={(e) =>
                            collectionMutation.mutate({
                              id: order._id,
                              soCollectionStatus: e.target
                                .value as SoCollectionStatus,
                            })
                          }
                          aria-label="SO কালেকশন স্ট্যাটাস"
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer focus:outline-none ${colMeta.badge}`}
                        >
                          <option value="DIRECT">সরাসরি ডিলার</option>
                          <option value="NOT_COLLECTED">কালেকশন হয়নি</option>
                          <option value="COLLECTED">SO নগদ সংগ্রহ</option>
                          <option value="SETTLED">সেটেল্ড</option>
                        </select>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <select
                          value={order.status}
                          disabled={statusMutation.isPending}
                          onChange={(e) =>
                            statusMutation.mutate({
                              id: order._id,
                              status: e.target.value as DealerOrderStatus,
                            })
                          }
                          aria-label="অর্ডার স্ট্যাটাস"
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer focus:outline-none ${stMeta.badge}`}
                        >
                          <option value="PENDING">পেন্ডিং</option>
                          <option value="CONFIRMED">কনফার্মড</option>
                          <option value="DELIVERED">ডেলিভারড</option>
                          <option value="CANCELLED">বাতিল</option>
                        </select>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewOrder(order)}
                            title="চালান / বিস্তারিত দেখুন"
                            className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer transition"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {order.soCollectionStatus === "COLLECTED" && (
                            <button
                              type="button"
                              onClick={() =>
                                collectionMutation.mutate({
                                  id: order._id,
                                  soCollectionStatus: "SETTLED",
                                })
                              }
                              title="সেটেল্ড হিসেবে চিহ্নিত করুন"
                              className="w-8 h-8 rounded-lg hover:bg-emerald-50 text-emerald-600 flex items-center justify-center cursor-pointer transition"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteOrder(order)}
                            title="অর্ডার মুছে ফেলুন"
                            className="w-8 h-8 rounded-lg hover:bg-red-50 text-red-500 flex items-center justify-center cursor-pointer transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Dealer & SO Order Modal (Matches Screenshot 2) */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-[740px] max-h-[92vh] overflow-y-auto p-0 gap-0 rounded-2xl">
          <form onSubmit={handleSubmitOrder} className="flex flex-col">
            <DialogHeader className="px-6 pt-5 pb-4 border-b border-slate-100">
              <DialogTitle className="text-lg font-extrabold text-slate-900">
                নতুন পাইকারি ডিলার ও SO অর্ডার তৈরি করুন
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                ডিলার ও সেলস অফিসার নির্বাচন করুন এবং পাইকারি মূল্যে পণ্য যোগ করুন
              </DialogDescription>
            </DialogHeader>

            <div className="px-6 py-5 space-y-4">
              {/* Row 1: Dealer & Sales Officer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 block">
                    ডিলার <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    required
                    value={selectedDealerId}
                    onChange={(e) => handleDealerChange(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-200 cursor-pointer"
                  >
                    <option value="">-- ডিলার সিলেক্ট করুন --</option>
                    {allDealers.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.shopName} ({d.name} - {d.zone})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 block">
                    Sales Officer (SO) নির্বাচন করুন
                  </label>
                  <select
                    value={selectedSoId}
                    onChange={(e) => setSelectedSoId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-indigo-200 bg-white text-xs sm:text-sm font-semibold text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-200 cursor-pointer"
                  >
                    <option value="">-- সরাসরি ডিলার অর্ডার (কোনো SO নেই) --</option>
                    {salesOfficers.map((so) => (
                      <option key={so._id} value={so._id}>
                        {so.name} ({so.phone})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Customer Name & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 block">
                    কাস্টমার নাম (ঐচ্ছিক)
                  </label>
                  <Input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Al-Amin Motors"
                    className="h-10 rounded-xl border-slate-200 text-xs sm:text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 block">
                    কাস্টমার মোবাইল নম্বর
                  </label>
                  <Input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="h-10 rounded-xl border-slate-200 text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Highlighted SO Cash Collection Checkbox */}
              <label className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-indigo-50/70 border border-indigo-100 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={soCollectedCash}
                  onChange={(e) => setSoCollectedCash(e.target.checked)}
                  className="w-4 h-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-400 cursor-pointer"
                />
                <span className="text-xs font-bold text-indigo-800">
                  সেলস অফিসার কাস্টমারের কাছ থেকে নগদ টাকা সংগ্রহ করেছেন
                </span>
              </label>

              {/* Product Search & Selector */}
              <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-3.5 space-y-2 relative">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    পণ্য নির্বাচন ও যোগ করুন
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    ইনভেন্টরি থেকে সিলেক্ট করুন
                  </span>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    value={productQuery}
                    onFocus={() => setProductDropdownOpen(true)}
                    onChange={(e) => {
                      setProductQuery(e.target.value);
                      setProductDropdownOpen(true);
                    }}
                    placeholder="পণ্য বা পার্ট নম্বর সার্চ করুন..."
                    className="pl-9 pr-8 h-10 rounded-xl bg-white border-slate-200 text-xs sm:text-sm"
                  />
                  {productDropdownOpen && (
                    <button
                      type="button"
                      onClick={() => setProductDropdownOpen(false)}
                      aria-label="তালিকা বন্ধ করুন"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {productDropdownOpen && (
                  <div className="max-h-52 overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-lg divide-y divide-slate-100">
                    {productsQuery.isLoading ? (
                      <div className="px-3.5 py-4 flex items-center justify-center gap-2 text-xs text-slate-500">
                        <Spinner size="sm" className="text-[#DC2626]" />
                        <span>ইনভেন্টরি লোড হচ্ছে...</span>
                      </div>
                    ) : inventoryMatches.length === 0 ? (
                      <div className="px-3.5 py-4 text-center text-xs text-slate-400">
                        কোনো পণ্য পাওয়া যায়নি।
                      </div>
                    ) : (
                      inventoryMatches.map((p) => {
                        const wsPrice = Math.round(
                          p.wholesalePrice && p.wholesalePrice > 0
                            ? p.wholesalePrice
                            : p.sellingPrice
                        );
                        return (
                          <button
                            key={p._id}
                            type="button"
                            onClick={() => handleAddProduct(p)}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-red-50/50 transition flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">
                                {p.title}
                              </p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Part/SKU: {p.sku} · {p.brand}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-xs font-extrabold text-[#DC2626]">
                                {fmtTk(wsPrice)}
                              </p>
                              <p className="text-[10px] font-semibold text-emerald-600">
                                Stock: {p.stock}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Order Items List */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800">
                  অর্ডার আইটেম তালিকা ({cartItems.length})
                </p>

                {cartItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 py-6 px-4 text-center text-xs text-slate-400">
                    কোনো পণ্য এখনো যোগ করা হয়নি। উপরের সার্চবক্স থেকে পণ্য যোগ করুন।
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                    {cartItems.map((item) => (
                      <div
                        key={item.productId}
                        className="px-3.5 py-2.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            SKU: {item.sku}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-slate-500">৳</span>
                            <Input
                              type="number"
                              min={0}
                              value={item.unitPrice}
                              onChange={(e) =>
                                handleUpdatePrice(item.productId, e.target.value)
                              }
                              aria-label="পাইকারি দর"
                              className="w-20 h-8 text-xs font-semibold rounded-lg px-2"
                            />
                          </div>

                          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(item.productId, -1)}
                              className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-l-lg cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center text-xs font-bold text-slate-900">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(item.productId, 1)}
                              className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-r-lg cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <span className="w-18 text-right text-xs font-extrabold text-slate-900">
                            {fmtTk(item.total)}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.productId)}
                            className="w-7 h-7 rounded-lg hover:bg-red-50 text-red-500 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom Summary Grid */}
              <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">
                      ডিলার কমিশন রেট (% Default Tier Rate)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={commissionRate}
                      onChange={(e) => setCommissionRate(e.target.value)}
                      className="h-9.5 rounded-xl bg-white border-slate-200 text-sm font-extrabold text-[#DC2626]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">
                      অগ্রিম / নগদ প্রদান (Paid Amount ৳)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                      className="h-9.5 rounded-xl bg-white border-slate-200 text-sm font-bold text-slate-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">
                      নোট / রিমার্কস
                    </label>
                    <Input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="অর্ডার সংক্রান্ত মন্তব্য..."
                      className="h-9.5 rounded-xl bg-white border-slate-200 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200/80 p-4 flex flex-col justify-between gap-2.5 text-xs">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 font-medium">
                        পাইকারি সাবটোটাল:
                      </span>
                      <span className="font-extrabold text-slate-900">
                        {fmtTk(subtotal)}
                      </span>
                    </div>

                    {commissionAmount > 0 && (
                      <div className="flex items-center justify-between text-purple-700">
                        <span className="font-medium">
                          ডিলার কমিশন ({numericCommission}%):
                        </span>
                        <span className="font-bold">
                          - {fmtTk(commissionAmount)}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                      <span className="font-extrabold text-slate-900">
                        অ্যাডমিন বরাবরে প্রদেয় (Payable):
                      </span>
                      <span className="text-sm font-extrabold text-[#DC2626]">
                        {fmtTk(netPayable)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-emerald-700">
                      <span className="font-bold">নগদ জমা (Paid):</span>
                      <span className="font-bold">{fmtTk(numericPaid)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                    <span className="font-extrabold text-[#DC2626]">
                      বকেয়া হিসেবে যুক্ত হবে (Due):
                    </span>
                    <span className="text-sm font-extrabold text-[#DC2626]">
                      {fmtTk(dueAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="px-6 py-4 border-t border-slate-100 bg-white rounded-b-2xl flex flex-row items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl h-10 px-5 text-xs font-bold cursor-pointer"
              >
                বাতিল
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-xl h-10 px-6 text-xs font-bold cursor-pointer"
              >
                {createMutation.isPending
                  ? "তৈরি হচ্ছে..."
                  : "অর্ডার নিশ্চিত করুন"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Order Details / Invoice Preview Modal */}
      <Dialog
        open={Boolean(viewOrder)}
        onOpenChange={(open) => {
          if (!open) setViewOrder(null);
        }}
      >
        <DialogContent className="sm:max-w-[560px] rounded-2xl">
          {viewOrder && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <span>চালান #{viewOrder.orderNumber}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${ORDER_STATUS_META[viewOrder.status].badge}`}
                  >
                    {ORDER_STATUS_META[viewOrder.status].label}
                  </span>
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  তারিখ: {fmtDate(viewOrder.createdAt)} · জোন:{" "}
                  {viewOrder.dealerZone}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase">
                      ডিলার
                    </p>
                    <p className="font-bold text-slate-900 mt-0.5">
                      {viewOrder.dealerShopName}
                    </p>
                    <p className="text-slate-600">{viewOrder.dealerName}</p>
                    <p className="text-slate-500">{viewOrder.dealerPhone}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase">
                      SO ও কাস্টমার
                    </p>
                    <p className="font-bold text-indigo-700 mt-0.5">
                      {viewOrder.salesOfficerName || "সরাসরি ডিলার অর্ডার"}
                    </p>
                    {viewOrder.customerName && (
                      <p className="text-slate-700">{viewOrder.customerName}</p>
                    )}
                    {viewOrder.customerPhone && (
                      <p className="text-slate-500">{viewOrder.customerPhone}</p>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-bold">
                      <tr>
                        <th className="px-3 py-2 text-left">পণ্য</th>
                        <th className="px-3 py-2 text-right">দর</th>
                        <th className="px-3 py-2 text-center">সংখ্যা</th>
                        <th className="px-3 py-2 text-right">মোট</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {viewOrder.items.map((it) => (
                        <tr key={it.productId}>
                          <td className="px-3 py-2 font-medium text-slate-800">
                            {it.title}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {fmtTk(it.unitPrice)}
                          </td>
                          <td className="px-3 py-2 text-center font-bold">
                            {it.qty}
                          </td>
                          <td className="px-3 py-2 text-right font-bold">
                            {fmtTk(it.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-600">পাইকারি সাবটোটাল</span>
                    <span className="font-bold">
                      {fmtTk(viewOrder.subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-purple-700">
                    <span>ডিলার কমিশন ({viewOrder.commissionPercent}%)</span>
                    <span className="font-bold">
                      - {fmtTk(viewOrder.commissionAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-slate-200 font-extrabold text-slate-900">
                    <span>অ্যাডমিন প্রদেয় (Payable)</span>
                    <span className="text-[#DC2626]">
                      {fmtTk(viewOrder.netPayable)}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>নগদ জমা (Paid)</span>
                    <span>{fmtTk(viewOrder.paidAmount)}</span>
                  </div>
                  <div className="flex justify-between text-[#DC2626] font-extrabold">
                    <span>বকেয়া (Due)</span>
                    <span>{fmtTk(viewOrder.dueAmount)}</span>
                  </div>
                </div>

                {viewOrder.note && (
                  <p className="text-xs text-slate-600 bg-amber-50/70 border border-amber-200/70 rounded-xl px-3 py-2">
                    <span className="font-bold">নোট:</span> {viewOrder.note}
                  </p>
                )}
              </div>

              <DialogFooter className="flex flex-row justify-end gap-2 mt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => window.print()}
                  className="rounded-xl h-9 text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 mr-1.5" />
                  প্রিন্ট
                </Button>
                <Button
                  type="button"
                  onClick={() => setViewOrder(null)}
                  className="rounded-xl h-9 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                >
                  বন্ধ করুন
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

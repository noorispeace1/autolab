"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  Barcode as BarcodeIcon,
  Check,
  EyeOff,
  FolderTree,
  Layers,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  Printer,
  Star,
  Tag,
  Ticket,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { adminApi } from "@/lib/admin-api";
import type {
  AdminBranch,
  AdminReviewRecord,
  AdminSectionKey,
} from "@/types/admin";

interface CatalogViewsProps {
  section: Extract<
    AdminSectionKey,
    | "products"
    | "categories"
    | "subcategories"
    | "childcategories"
    | "brands"
    | "barcode"
    | "coupons"
    | "reviews"
    | "stock-transfers"
    | "suppliers"
    | "zones"
  >;
  branchId: string;
  globalSearch: string;
  branches: AdminBranch[];
  onDataChanged: () => void;
}

const fmtBDT = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;

export function AdminCatalogViews({
  section,
  branchId,
  globalSearch,
  branches,
  onDataChanged,
}: CatalogViewsProps) {
  const queryClient = useQueryClient();

  // Form states
  const [catTitle, setCatTitle] = useState("");
  const [catParentId, setCatParentId] = useState("");
  const [brandName, setBrandName] = useState("");
  const [brandOrigin, setBrandOrigin] = useState("India");
  const [couponForm, setCouponForm] = useState({
    code: "",
    discountType: "PERCENT" as "PERCENT" | "FIXED",
    discountValue: "10",
    minSpend: "1000",
    expiresAt: "2027-03-31",
  });
  const [transferForm, setTransferForm] = useState({
    productTitle: "",
    fromBranch: branches[0]?.name || "Jashore Main Branch",
    toBranch: branches[1]?.name || "Dhaka Mirpur Hub",
    quantity: "5",
  });
  const [supplierForm, setSupplierForm] = useState({
    name: "",
    companyName: "",
    phone: "",
    address: "",
  });
  const [zoneForm, setZoneForm] = useState({
    name: "",
    code: "",
    districts: "",
    deliveryCharge: "100",
  });

  // TanStack Queries
  const productsQuery = useQuery({
    queryKey: ["admin", "products", branchId, globalSearch],
    queryFn: () => adminApi.getProducts(branchId, globalSearch),
    enabled: section === "products" || section === "barcode" || section === "stock-transfers",
  });

  const categoriesQuery = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: () => adminApi.getCategories(),
    enabled:
      section === "categories" ||
      section === "subcategories" ||
      section === "childcategories",
  });

  const brandsQuery = useQuery({
    queryKey: ["admin", "brands"],
    queryFn: () => adminApi.getBrands(),
    enabled: section === "brands",
  });

  const couponsQuery = useQuery({
    queryKey: ["admin", "coupons"],
    queryFn: () => adminApi.getCoupons(),
    enabled: section === "coupons",
  });

  const reviewsQuery = useQuery({
    queryKey: ["admin", "reviews"],
    queryFn: () => adminApi.getReviews(),
    enabled: section === "reviews",
  });

  const transfersQuery = useQuery({
    queryKey: ["admin", "stock-transfers"],
    queryFn: () => adminApi.getTransfers(),
    enabled: section === "stock-transfers",
  });

  const suppliersQuery = useQuery({
    queryKey: ["admin", "suppliers"],
    queryFn: () => adminApi.getSuppliers(),
    enabled: section === "suppliers",
  });

  const zonesQuery = useQuery({
    queryKey: ["admin", "zones"],
    queryFn: () => adminApi.getZones(),
    enabled: section === "zones",
  });

  // Mutations
  const createCategoryMut = useMutation({
    mutationFn: adminApi.createCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
      toast.success("Category saved!");
      setCatTitle("");
      setCatParentId("");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createBrandMut = useMutation({
    mutationFn: adminApi.createBrand,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "brands"] });
      toast.success("Brand added!");
      setBrandName("");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createCouponMut = useMutation({
    mutationFn: adminApi.createCoupon,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "coupons"] });
      toast.success("Coupon created!");
      setCouponForm({
        code: "",
        discountType: "PERCENT",
        discountValue: "10",
        minSpend: "1000",
        expiresAt: "2027-03-31",
      });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleCouponMut = useMutation({
    mutationFn: adminApi.toggleCoupon,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "coupons"] });
      toast.success("Coupon status updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const reviewStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AdminReviewRecord["status"] }) =>
      adminApi.updateReviewStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] });
      toast.success("Review status updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createTransferMut = useMutation({
    mutationFn: adminApi.createTransfer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "stock-transfers"] });
      onDataChanged();
      toast.success("Stock transfer recorded!");
      setTransferForm((prev) => ({ ...prev, productTitle: "", quantity: "5" }));
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createSupplierMut = useMutation({
    mutationFn: adminApi.createSupplier,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "suppliers"] });
      toast.success("Supplier added!");
      setSupplierForm({ name: "", companyName: "", phone: "", address: "" });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createZoneMut = useMutation({
    mutationFn: adminApi.createZone,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "zones"] });
      toast.success("Delivery zone added!");
      setZoneForm({ name: "", code: "", districts: "", deliveryCharge: "100" });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // 1. ALL PRODUCTS (Card grid matching screenshot!)
  if (section === "products") {
    const items = productsQuery.data ?? [];
    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white rounded-2xl border border-slate-200 px-5 py-4 shadow-2xs">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-red-600" />
              All Products ({items.length})
            </h3>
            <p className="text-xs text-slate-500">
              Powered by TanStack Query + Express Fetch API
            </p>
          </div>
          {productsQuery.isFetching ? (
            <Badge className="bg-red-50 text-red-600 border border-red-200">
              Syncing...
            </Badge>
          ) : null}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
          {items.map((p) => {
            const wsPrice = Math.round(p.sellingPrice * 0.94 * 100) / 100;
            const low = p.stock <= p.lowStockThreshold;
            return (
              <div
                key={p._id}
                className="bg-white rounded-2xl border border-slate-200/90 hover:border-purple-300 hover:shadow-md transition-all p-3 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="relative h-36 sm:h-40 rounded-xl bg-slate-200/65 flex items-center justify-center mb-3 overflow-hidden">
                    <span
                      className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold text-white ${
                        low ? "bg-red-600" : "bg-emerald-600"
                      }`}
                    >
                      Stock: {p.stock}
                    </span>
                    <Package className="w-10 h-10 text-slate-400/70" />
                  </div>

                  <h4 className="font-bold text-xs sm:text-sm text-slate-900 leading-snug line-clamp-2 min-h-[2.4rem]">
                    {p.title}
                  </h4>

                  <div className="mt-2 flex items-center flex-wrap gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-bold font-mono">
                      Part No: {p.sku}
                    </span>
                    <span className="text-[11px] text-slate-500 font-medium">
                      {p.brand}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-end justify-between gap-2">
                  <div className="leading-tight">
                    <p className="text-xs font-semibold text-slate-600">
                      {fmtBDT(p.sellingPrice)}{" "}
                      <span className="text-[10px] text-slate-400 font-normal">
                        Retail
                      </span>
                    </p>
                    <p className="text-xs sm:text-sm font-extrabold text-purple-700 mt-0.5">
                      {fmtBDT(wsPrice)}{" "}
                      <span className="text-[10px] text-purple-500 font-bold">
                        WS
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toast.success(`Selected ${p.title}`)}
                    aria-label="Quick add product"
                    className="w-8 h-8 rounded-lg bg-purple-600 hover:bg-purple-700 text-white flex items-center justify-center shadow-xs transition active:scale-95 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 2. CATEGORY / SUB CATEGORY / CHILD CATEGORY
  if (
    section === "categories" ||
    section === "subcategories" ||
    section === "childcategories"
  ) {
    const level: 0 | 1 | 2 =
      section === "categories" ? 0 : section === "subcategories" ? 1 : 2;
    const allCats = categoriesQuery.data ?? [];
    const list = allCats.filter((c) => c.level === level);
    const parents = allCats.filter((c) => c.level === level - 1);
    const titleLabel =
      level === 0 ? "Category" : level === 1 ? "Sub Category" : "Child Category";

    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
            <FolderTree className="w-5 h-5 text-red-600" />
            Add {titleLabel}
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!catTitle.trim()) return;
              createCategoryMut.mutate({
                title: catTitle,
                level,
                parentId: level > 0 ? catParentId || parents[0]?._id || null : null,
              });
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <Input
              required
              placeholder={`${titleLabel} Name`}
              value={catTitle}
              onChange={(e) => setCatTitle(e.target.value)}
              className="h-10 rounded-xl"
            />
            {level > 0 ? (
              <select
                value={catParentId}
                onChange={(e) => setCatParentId(e.target.value)}
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm"
              >
                <option value="">Select Parent...</option>
                {parents.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title}
                  </option>
                ))}
              </select>
            ) : null}
            <Button
              type="submit"
              disabled={createCategoryMut.isPending}
              className="h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white cursor-pointer"
            >
              <Plus className="w-4 h-4 mr-1" />
              Save {titleLabel}
            </Button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-4 h-4 text-red-600" />
            {titleLabel} List ({list.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">{c.title}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{c.slug}</td>
                    <td className="px-4 py-3">
                      <Badge className="bg-slate-100 text-slate-700">L{c.level}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {c.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // 3. BRANDS
  if (section === "brands") {
    const brands = brandsQuery.data ?? [];
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
            <Tag className="w-5 h-5 text-red-600" /> Add Brand
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!brandName.trim()) return;
              createBrandMut.mutate({ name: brandName, origin: brandOrigin });
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <Input
              required
              placeholder="Brand Name (e.g. BAJAJ)"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="h-10 rounded-xl"
            />
            <Input
              placeholder="Origin (India, Japan...)"
              value={brandOrigin}
              onChange={(e) => setBrandOrigin(e.target.value)}
              className="h-10 rounded-xl"
            />
            <Button
              type="submit"
              disabled={createBrandMut.isPending}
              className="h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white cursor-pointer"
            >
              + Add Brand
            </Button>
          </form>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {brands.map((b) => (
            <div
              key={b._id}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs"
            >
              <p className="text-base font-extrabold text-slate-900">{b.name}</p>
              <p className="text-xs text-slate-500 mt-0.5">Origin: {b.origin}</p>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-600">{b.productCount} products</span>
                <Badge className="bg-emerald-50 text-emerald-700">Active</Badge>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 4. BARCODE GENERATOR
  if (section === "barcode") {
    const items = productsQuery.data ?? [];
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 px-5 py-4 flex items-center justify-between shadow-2xs">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <BarcodeIcon className="w-5 h-5 text-red-600" />
              Barcode Label Generator
            </h3>
            <p className="text-xs text-slate-500">
              Printable SKU labels for inventory shelves &amp; POS scanner
            </p>
          </div>
          <Button
            onClick={() => window.print()}
            className="bg-slate-900 hover:bg-black text-white rounded-xl cursor-pointer"
          >
            <Printer className="w-4 h-4 mr-1.5" /> Print Labels
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((p) => (
            <div
              key={p._id}
              className="bg-white rounded-2xl border border-dashed border-slate-300 p-4 text-center shadow-2xs"
            >
              <p className="text-xs font-bold text-slate-900 truncate">
                {p.title}
              </p>
              <div className="my-3 h-12 flex items-end justify-center gap-[2px]">
                {Array.from(p.sku + "821").map((ch, i) => (
                  <span
                    key={`${p._id}-${i}`}
                    className="bg-slate-900 inline-block h-full"
                    style={{
                      width: (ch.charCodeAt(0) % 3) + 1.5,
                    }}
                  />
                ))}
              </div>
              <p className="font-mono text-xs font-bold tracking-widest text-slate-700">
                {p.sku}
              </p>
              <p className="text-xs font-extrabold text-red-600 mt-1">
                {fmtBDT(p.sellingPrice)}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 5. COUPONS
  if (section === "coupons") {
    const coupons = couponsQuery.data ?? [];
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
            <Ticket className="w-5 h-5 text-red-600" />
            Create Promo Coupon
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!couponForm.code.trim()) return;
              createCouponMut.mutate({
                code: couponForm.code,
                discountType: couponForm.discountType,
                discountValue: Number(couponForm.discountValue || 10),
                minSpend: Number(couponForm.minSpend || 0),
                expiresAt: couponForm.expiresAt,
              });
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
          >
            <Input
              required
              placeholder="CODE (e.g. EID20)"
              value={couponForm.code}
              onChange={(e) =>
                setCouponForm((c) => ({ ...c, code: e.target.value.toUpperCase() }))
              }
              className="h-10 rounded-xl font-mono"
            />
            <select
              value={couponForm.discountType}
              onChange={(e) =>
                setCouponForm((c) => ({
                  ...c,
                  discountType: e.target.value as "PERCENT" | "FIXED",
                }))
              }
              className="h-10 rounded-xl border border-input bg-white px-3 text-sm"
            >
              <option value="PERCENT">Percent (%)</option>
              <option value="FIXED">Fixed (৳)</option>
            </select>
            <Input
              type="number"
              min={1}
              placeholder="Value"
              value={couponForm.discountValue}
              onChange={(e) =>
                setCouponForm((c) => ({ ...c, discountValue: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              type="date"
              value={couponForm.expiresAt}
              onChange={(e) =>
                setCouponForm((c) => ({ ...c, expiresAt: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Button
              type="submit"
              disabled={createCouponMut.isPending}
              className="h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white cursor-pointer"
            >
              + Create Coupon
            </Button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900">
            Active Coupons ({coupons.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3">Usage</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {coupons.map((cp) => (
                  <tr key={cp._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-red-600">
                      {cp.code}
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {cp.discountType === "PERCENT"
                        ? `${cp.discountValue}% OFF`
                        : `৳${cp.discountValue} OFF`}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {cp.usedCount} / {cp.usageLimit}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{cp.expiresAt}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleCouponMut.mutate(cp._id)}
                        className="cursor-pointer"
                      >
                        <Badge
                          className={
                            cp.isActive
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-500 border border-slate-200"
                          }
                        >
                          {cp.isActive ? "Active" : "Disabled"}
                        </Badge>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // 6. REVIEWS
  if (section === "reviews") {
    const reviews = reviewsQuery.data ?? [];
    return (
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-red-600" />
          Customer Reviews ({reviews.length})
        </div>
        <div className="divide-y divide-slate-100">
          {reviews.map((r) => (
            <div
              key={r._id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold text-slate-900 text-sm">
                    {r.customerName}
                  </p>
                  <span className="inline-flex items-center text-amber-500">
                    {Array.from({ length: r.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-amber-400" />
                    ))}
                  </span>
                  <Badge
                    className={
                      r.status === "APPROVED"
                        ? "bg-emerald-50 text-emerald-700"
                        : r.status === "HIDDEN"
                          ? "bg-slate-100 text-slate-600"
                          : "bg-amber-50 text-amber-700"
                    }
                  >
                    {r.status}
                  </Badge>
                </div>
                <p className="text-xs font-semibold text-red-600 mt-1">
                  {r.productTitle}
                </p>
                <p className="text-xs text-slate-600 mt-1">{r.comment}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="xs"
                  onClick={() =>
                    reviewStatusMut.mutate({ id: r._id, status: "APPROVED" })
                  }
                  className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
                >
                  <Check className="w-3 h-3 mr-1" /> Approve
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    reviewStatusMut.mutate({ id: r._id, status: "HIDDEN" })
                  }
                  className="rounded-lg cursor-pointer"
                >
                  <EyeOff className="w-3 h-3 mr-1" /> Hide
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 7. STOCK TRANSFERS
  if (section === "stock-transfers") {
    const transfers = transfersQuery.data ?? [];
    const products = productsQuery.data ?? [];
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
            <ArrowLeftRight className="w-5 h-5 text-red-600" />
            New Stock Transfer
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!transferForm.productTitle.trim()) return;
              createTransferMut.mutate({
                productTitle: transferForm.productTitle,
                fromBranch: transferForm.fromBranch,
                toBranch: transferForm.toBranch,
                quantity: Number(transferForm.quantity || 1),
              });
            }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3"
          >
            <Input
              required
              list="transfer-products"
              placeholder="Select / type product"
              value={transferForm.productTitle}
              onChange={(e) =>
                setTransferForm((t) => ({ ...t, productTitle: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <datalist id="transfer-products">
              {products.map((p) => (
                <option key={p._id} value={p.title} />
              ))}
            </datalist>
            <Input
              placeholder="From Branch"
              value={transferForm.fromBranch}
              onChange={(e) =>
                setTransferForm((t) => ({ ...t, fromBranch: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              placeholder="To Branch"
              value={transferForm.toBranch}
              onChange={(e) =>
                setTransferForm((t) => ({ ...t, toBranch: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              required
              type="number"
              min={1}
              placeholder="Qty"
              value={transferForm.quantity}
              onChange={(e) =>
                setTransferForm((t) => ({ ...t, quantity: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Button
              type="submit"
              disabled={createTransferMut.isPending}
              className="h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white cursor-pointer"
            >
              Transfer
            </Button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900">
            Stock Transfers ({transfers.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Transfer No</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">From → To</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transfers.map((tr) => (
                  <tr key={tr._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-indigo-700">
                      {tr.transferNo}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {tr.productTitle}
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs">
                      {tr.fromBranch} → {tr.toBranch}
                    </td>
                    <td className="px-4 py-3 font-bold">{tr.quantity}</td>
                    <td className="px-4 py-3">
                      <Badge className="bg-emerald-50 text-emerald-700">
                        {tr.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // 8. SUPPLIERS (মহাজন)
  if (section === "suppliers") {
    const suppliers = suppliersQuery.data ?? [];
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
            <Truck className="w-5 h-5 text-red-600" />
            Add Supplier (মহাজন)
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createSupplierMut.mutate(supplierForm);
            }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3"
          >
            <Input
              required
              placeholder="Contact Name"
              value={supplierForm.name}
              onChange={(e) =>
                setSupplierForm((s) => ({ ...s, name: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              required
              placeholder="Company Name"
              value={supplierForm.companyName}
              onChange={(e) =>
                setSupplierForm((s) => ({ ...s, companyName: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              required
              placeholder="Phone"
              value={supplierForm.phone}
              onChange={(e) =>
                setSupplierForm((s) => ({ ...s, phone: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              placeholder="Address"
              value={supplierForm.address}
              onChange={(e) =>
                setSupplierForm((s) => ({ ...s, address: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Button
              type="submit"
              disabled={createSupplierMut.isPending}
              className="h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white cursor-pointer"
            >
              + Add Supplier
            </Button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900">
            Suppliers List ({suppliers.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Company / Owner</th>
                  <th className="px-4 py-3">Address</th>
                  <th className="px-4 py-3">Total Purchased</th>
                  <th className="px-4 py-3">Due Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.map((sup) => (
                  <tr key={sup._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {sup.companyName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {sup.name} • {sup.phone}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{sup.address}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {fmtBDT(sup.totalPurchased)}
                    </td>
                    <td className="px-4 py-3 font-bold text-amber-600">
                      {fmtBDT(sup.dueBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // 9. ZONES (জোন ব্যবস্থাপনা)
  const zones = zonesQuery.data ?? [];
  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
          <MapPin className="w-5 h-5 text-red-600" />
          Add Zone (জোন ব্যবস্থাপনা)
        </h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createZoneMut.mutate({
              name: zoneForm.name,
              code: zoneForm.code,
              districts: zoneForm.districts,
              deliveryCharge: Number(zoneForm.deliveryCharge || 100),
            });
          }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <Input
            required
            placeholder="Zone Name"
            value={zoneForm.name}
            onChange={(e) => setZoneForm((z) => ({ ...z, name: e.target.value }))}
            className="h-10 rounded-xl"
          />
          <Input
            required
            placeholder="Code (ZN-CTG)"
            value={zoneForm.code}
            onChange={(e) => setZoneForm((z) => ({ ...z, code: e.target.value }))}
            className="h-10 rounded-xl font-mono"
          />
          <Input
            placeholder="Districts covered"
            value={zoneForm.districts}
            onChange={(e) =>
              setZoneForm((z) => ({ ...z, districts: e.target.value }))
            }
            className="h-10 rounded-xl"
          />
          <Input
            type="number"
            min={0}
            placeholder="Delivery Charge ৳"
            value={zoneForm.deliveryCharge}
            onChange={(e) =>
              setZoneForm((z) => ({ ...z, deliveryCharge: e.target.value }))
            }
            className="h-10 rounded-xl"
          />
          <Button
            type="submit"
            disabled={createZoneMut.isPending}
            className="h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white cursor-pointer"
          >
            + Add Zone
          </Button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {zones.map((z) => {
          const isDivision = z.type === "DIVISION" || z.code.startsWith("DIV-");
          return (
            <div
              key={z._id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Badge className="bg-red-50 text-red-700 border border-red-200 font-mono">
                    {z.code}
                  </Badge>
                  <Badge
                    className={
                      isDivision
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-slate-100 text-slate-700 border border-slate-200"
                    }
                  >
                    {isDivision ? "BD Division" : "Custom"}
                  </Badge>
                  {z.isDefault ? (
                    <Badge className="bg-amber-50 text-amber-700 border border-amber-200">
                      Default
                    </Badge>
                  ) : null}
                </div>
                <span className="text-xs font-bold text-slate-900 shrink-0">
                  ৳{z.deliveryCharge} delivery
                </span>
              </div>
              <h4 className="font-bold text-slate-900">
                {z.name}
                {z.bnName ? (
                  <span className="text-xs font-semibold text-slate-500 ml-1.5">
                    ({z.bnName})
                  </span>
                ) : null}
              </h4>
              <p className="text-xs text-slate-500 mt-1">{z.districts}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

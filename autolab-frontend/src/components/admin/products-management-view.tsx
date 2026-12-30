"use client";

import React, { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Box,
  Camera,
  Check,
  Download,
  Eye,
  FileSpreadsheet,
  Globe,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  Search,
  Smartphone,
  Sparkles,
  SquarePen,
  Trash2,
  Upload,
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
import { adminApi } from "@/lib/admin-api";
import {
  TablePagination,
  usePagination,
} from "@/components/admin/table-pagination";
import type { AdminBranch, AdminProduct } from "@/types/admin";

interface ProductsManagementViewProps {
  branchId: string;
  globalSearch?: string;
  branches: AdminBranch[];
  onDataChanged: () => void;
}

const fmtBDT = (value: number) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

function toSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function pctDiff(value: number, base: number): number {
  if (!base || base <= 0) return 0;
  return Math.round(((value - base) / base) * 100);
}

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB raw limit
const MAX_IMAGE_DIM = 800;

async function processImageFile(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Only JPG, PNG, WebP, or GIF images are allowed.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Image must be smaller than 5 MB.");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      // Keep small GIFs intact so animation isn't lost
      if (file.type === "image/gif" && file.size <= 512 * 1024) {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid or corrupted image file."));
      img.onload = () => {
        const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/webp", 0.82);
        resolve(compressed.startsWith("data:image/webp") ? compressed : canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function ProductsManagementView({
  branchId,
  globalSearch = "",
  branches,
  onDataChanged,
}: ProductsManagementViewProps) {
  const queryClient = useQueryClient();

  // Filters & view state
  const [searchQuery, setSearchQuery] = useState(globalSearch);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [subcategoryFilter, setSubcategoryFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");

  // Modals
  const [addOpen, setAddOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminProduct | null>(null);
  const [viewProduct, setViewProduct] = useState<AdminProduct | null>(null);
  const [stockTarget, setStockTarget] = useState<AdminProduct | null>(null);
  const [stockInput, setStockInput] = useState("");

  // Add New Product Form State
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [mainCategory, setMainCategory] = useState("");
  const [subCategory, setSubCategory] = useState("");
  const [childCategory, setChildCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [sku, setSku] = useState("");
  const [videoLink, setVideoLink] = useState("");
  const [icRate, setIcRate] = useState("");
  const [buyingPrice, setBuyingPrice] = useState("");
  const [wholesalePrice, setWholesalePrice] = useState("");
  const [retailPrice, setRetailPrice] = useState("");
  const [discountPrice, setDiscountPrice] = useState("");
  const [stockQty, setStockQty] = useState("");
  const [description, setDescription] = useState("");
  const [imageData, setImageData] = useState("");
  const [imageProcessing, setImageProcessing] = useState(false);
  const [uploadingProductId, setUploadingProductId] = useState<string | null>(null);
  const addImageInputRef = useRef<HTMLInputElement | null>(null);
  const rowImageInputRef = useRef<HTMLInputElement | null>(null);
  const rowImageTargetRef = useRef<AdminProduct | null>(null);
  const [showOnWeb, setShowOnWeb] = useState(true);
  const [showOnApp, setShowOnApp] = useState(true);
  const [visibility, setVisibility] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");
  const [tags, setTags] = useState("");

  // Queries
  const productsQuery = useQuery({
    queryKey: ["admin", "products", branchId, searchQuery],
    queryFn: () => adminApi.getProducts(branchId, searchQuery.trim() || undefined),
  });

  const categoriesQuery = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: () => adminApi.getCategories(),
  });

  const brandsQuery = useQuery({
    queryKey: ["admin", "brands"],
    queryFn: () => adminApi.getBrands(),
  });

  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);
  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data]
  );
  const brands = useMemo(() => brandsQuery.data ?? [], [brandsQuery.data]);

  const mainCategories = useMemo(
    () => categories.filter((c) => c.level === 0),
    [categories]
  );
  const subCategories = useMemo(
    () => categories.filter((c) => c.level === 1),
    [categories]
  );
  const childCategories = useMemo(
    () => categories.filter((c) => c.level === 2),
    [categories]
  );

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    for (const c of mainCategories) set.add(c.title);
    return Array.from(set).sort();
  }, [products, mainCategories]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "ALL" && p.category !== categoryFilter) {
        return false;
      }
      if (
        subcategoryFilter !== "ALL" &&
        !p.category.toLowerCase().includes(subcategoryFilter.toLowerCase())
      ) {
        return false;
      }
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, categoryFilter, subcategoryFilter, searchQuery]);

  const pagination = usePagination(filteredProducts, 10);

  // Derived pricing helpers for display
  const computeRates = (p: AdminProduct) => {
    const purchase = Number(p.buyingPrice || 0);
    const retail = Number(p.sellingPrice || 0);
    const ic = Math.round(purchase * 0.85 * 100) / 100;
    const wholesale =
      Math.round((purchase + (retail - purchase) * 0.65) * 100) / 100;
    return {
      ic,
      purchase,
      purchasePct: pctDiff(purchase, ic),
      wholesale,
      wholesalePct: pctDiff(wholesale, ic),
      retail,
      retailPct: pctDiff(retail, ic),
    };
  };

  // Mutations
  const createMutation = useMutation({
    mutationFn: () => {
      const targetBranchId =
        branchId === "all" ? branches[0]?._id || "branch-jashore" : branchId;
      return adminApi.createProduct({
        title: name.trim(),
        sku: sku.trim() || `SKU-${Date.now().toString().slice(-6)}`,
        brand: brand.trim() || "Generic",
        category: mainCategory || "Uncategorized",
        buyingPrice: Number(buyingPrice || icRate || 0),
        sellingPrice: Number(discountPrice || retailPrice || buyingPrice || 0),
        stock: Math.max(0, Number(stockQty || 0)),
        lowStockThreshold: 5,
        branchId: targetBranchId,
        unit: "Pcs",
        image: imageData.trim(),
        status: visibility,
      });
    },
    onSuccess: (created) => {
      toast.success(`Product "${created.title}" created successfully!`);
      setAddOpen(false);
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      onDataChanged();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to create product");
    },
  });

  const updateStockMutation = useMutation({
    mutationFn: ({ id, stock }: { id: string; stock: number }) =>
      adminApi.updateStock(id, stock),
    onSuccess: (updated) => {
      toast.success(`Updated stock for ${updated.title} to ${updated.stock}`);
      setStockTarget(null);
      setStockInput("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      onDataChanged();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to update stock");
    },
  });

  const updateImageMutation = useMutation({
    mutationFn: ({ id, image }: { id: string; image: string }) =>
      adminApi.updateProductImage(id, image),
    onMutate: ({ id }) => setUploadingProductId(id),
    onSuccess: (updated, vars) => {
      toast.success(
        vars.image
          ? `Image updated for ${updated.title}`
          : `Image removed for ${updated.title}`
      );
      setViewProduct((prev) =>
        prev && prev._id === updated._id ? { ...prev, image: updated.image } : prev
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      onDataChanged();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to update product image");
    },
    onSettled: () => setUploadingProductId(null),
  });

  const handleRowImageTrigger = (product: AdminProduct) => {
    rowImageTargetRef.current = product;
    if (rowImageInputRef.current) {
      rowImageInputRef.current.value = "";
      rowImageInputRef.current.click();
    }
  };

  const handleRowImageChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    const target = rowImageTargetRef.current;
    if (!file || !target) return;
    setUploadingProductId(target._id);
    try {
      const compressed = await processImageFile(file);
      updateImageMutation.mutate({ id: target._id, image: compressed });
    } catch (err) {
      setUploadingProductId(null);
      toast.error((err as Error).message || "Could not process image");
    }
  };

  const handleAddImageChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageProcessing(true);
    try {
      const compressed = await processImageFile(file);
      setImageData(compressed);
    } catch (err) {
      toast.error((err as Error).message || "Could not process image");
    } finally {
      setImageProcessing(false);
    }
  };

  const updateProductMutation = useMutation({
    mutationFn: () => {
      if (!editingProduct) throw new Error("No product selected for editing");
      return adminApi.updateProduct(editingProduct._id, {
        title: name.trim(),
        sku: sku.trim() || editingProduct.sku,
        brand: brand.trim() || "Generic",
        category: mainCategory || editingProduct.category || "Uncategorized",
        buyingPrice: Number(buyingPrice || icRate || 0),
        sellingPrice: Number(discountPrice || retailPrice || buyingPrice || 0),
        stock: Math.max(0, Number(stockQty || 0)),
        image: imageData.trim(),
        status: visibility,
      });
    },
    onSuccess: (updated) => {
      toast.success(`Product "${updated.title}" updated successfully!`);
      setAddOpen(false);
      setEditingProduct(null);
      setViewProduct((prev) => (prev && prev._id === updated._id ? updated : prev));
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      onDataChanged();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to update product");
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteProduct(id),
    onSuccess: () => {
      toast.success(`Product "${deleteTarget?.title || ""}" deleted.`);
      if (viewProduct && deleteTarget && viewProduct._id === deleteTarget._id) {
        setViewProduct(null);
      }
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      onDataChanged();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to delete product");
    },
  });

  const openEditModal = (product: AdminProduct) => {
    const rates = computeRates(product);
    setEditingProduct(product);
    setName(product.title);
    setSlug(toSlug(product.title));
    setMainCategory(product.category || "");
    setSubCategory("");
    setChildCategory("");
    setBrand(product.brand || "");
    setSku(product.sku || "");
    setVideoLink("");
    setIcRate(String(rates.ic || ""));
    setBuyingPrice(String(product.buyingPrice || ""));
    setWholesalePrice(String(rates.wholesale || ""));
    setRetailPrice(String(product.sellingPrice || ""));
    setDiscountPrice("");
    setStockQty(String(product.stock ?? 0));
    setDescription("");
    setImageData(product.image || "");
    setShowOnWeb(true);
    setShowOnApp(true);
    setVisibility(product.status);
    setTags(product.brand ? `${product.brand}` : "");
    setViewProduct(null);
    setAddOpen(true);
  };

  const resetForm = () => {
    setEditingProduct(null);
    setName("");
    setSlug("");
    setMainCategory("");
    setSubCategory("");
    setChildCategory("");
    setBrand("");
    setSku("");
    setVideoLink("");
    setIcRate("");
    setBuyingPrice("");
    setWholesalePrice("");
    setRetailPrice("");
    setDiscountPrice("");
    setStockQty("");
    setDescription("");
    setImageData("");
    setShowOnWeb(true);
    setShowOnApp(true);
    setVisibility("ACTIVE");
    setTags("");
  };

  const applyIcMarkup = (
    setter: (v: string) => void,
    mode: "percent" | "add",
    amount: number
  ) => {
    const base = Number(icRate || 0);
    if (!base) {
      toast.error("Enter IC Rate first");
      return;
    }
    const next =
      mode === "percent" ? base * (1 + amount / 100) : base + amount;
    setter(String(Math.round(next * 100) / 100));
  };

  const handleExportCsv = () => {
    const headers = [
      "Part No",
      "Product Name",
      "Brand",
      "Category",
      "Stock",
      "Purchase Rate",
      "Retail Rate",
      "Status",
    ];
    const rows = filteredProducts.map((p) => [
      p.sku,
      `"${p.title.replace(/"/g, '""')}"`,
      p.brand,
      p.category,
      String(p.stock),
      String(p.buyingPrice),
      String(p.sellingPrice),
      p.status,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "autolab-products.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredProducts.length} product(s) to CSV`);
  };

  const handleDownloadTemplate = () => {
    const csv =
      "Part No,Product Name,Brand,Category,Stock,Buying Price,Selling Price\nPN-1001,Example Brake Pad,Bajaj,Brakes,10,350,480\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "products-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded CSV import template");
  };

  return (
    <div className="space-y-4">
      {/* Shared hidden file input for inline table/grid/modal image upload */}
      <input
        ref={rowImageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleRowImageChange}
        className="hidden"
        aria-label="Upload product image"
      />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#DC2626] tracking-tight flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-[#DC2626]" />
            <span>Products Management</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create, update &amp; manage your products
          </p>
        </div>
      </div>

      {/* Toolbar Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px] max-w-[260px]">
          <Search className="w-4 h-4 text-rose-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              pagination.resetPage();
            }}
            placeholder="Search products..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-red-400"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            pagination.resetPage();
          }}
          className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <option value="ALL">All Categories</option>
          {categoryOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by subcategory"
          value={subcategoryFilter}
          onChange={(e) => {
            setSubcategoryFilter(e.target.value);
            pagination.resetPage();
          }}
          className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <option value="ALL">All Subcategories</option>
          {subCategories.map((sc) => (
            <option key={sc._id} value={sc.title}>
              {sc.title}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label="Start date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 cursor-pointer"
        />

        <input
          type="date"
          aria-label="End date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 cursor-pointer"
        />

        {/* Table / Grid Segmented Toggle */}
        <div className="inline-flex items-center p-0.5 rounded-xl border border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition ${
              viewMode === "table"
                ? "bg-white text-[#DC2626] shadow-xs"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition ${
              viewMode === "grid"
                ? "bg-white text-[#DC2626] shadow-xs"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Grid
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            toast.info("Use the Template button to prepare a CSV for import.")
          }
          className="h-9 px-3 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
        >
          <Upload className="w-3.5 h-3.5" />
          Import
        </button>

        <button
          type="button"
          onClick={handleExportCsv}
          className="h-9 px-3 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
        >
          <Download className="w-3.5 h-3.5" />
          Export
        </button>

        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Template
        </button>

        <button
          type="button"
          onClick={() => {
            resetForm();
            setAddOpen(true);
          }}
          className="h-9 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm shadow-red-500/20 cursor-pointer transition"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </section>

      {/* Content: Table or Grid */}
      {productsQuery.isPending ? (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-14 rounded-xl bg-slate-100 animate-pulse"
            />
          ))}
        </section>
      ) : filteredProducts.length === 0 ? (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-2.5">
          <Box className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">No products found</p>
          <p className="text-xs text-slate-400">
            Try clearing filters or add a new product.
          </p>
        </section>
      ) : viewMode === "table" ? (
        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1040px]">
              <thead className="bg-slate-50/90 border-b border-slate-200/80">
                <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-4 pr-2.5">Part No</th>
                  <th className="py-3 px-2.5 text-center w-[72px]">Image</th>
                  <th className="py-3 px-2.5">Product Name</th>
                  <th className="py-3 px-2.5">Brand Name</th>
                  <th className="py-3 px-2.5">Product Details</th>
                  <th className="py-3 px-2.5 text-right">IC Rate</th>
                  <th className="py-3 px-2.5 text-right">Purchase Rate</th>
                  <th className="py-3 px-2.5 text-right">Wholesale Rate</th>
                  <th className="py-3 px-2.5 text-right">Retail Rate</th>
                  <th className="py-3 pl-2.5 pr-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {pagination.paginatedItems.map((p) => {
                  const rates = computeRates(p);
                  const productSlug = `/${toSlug(p.title)}`;
                  const isLow = p.stock <= p.lowStockThreshold;

                  return (
                    <tr
                      key={p._id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 pl-4 pr-2.5 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded-md border border-blue-200 bg-blue-50/70 text-blue-700 font-mono text-[11px] font-bold">
                          {p.sku}
                        </span>
                      </td>

                      <td className="py-2.5 px-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleRowImageTrigger(p)}
                          disabled={uploadingProductId === p._id}
                          title={
                            p.image
                              ? "Click to replace product image"
                              : "Click to upload product image"
                          }
                          className="group relative w-11 h-11 mx-auto rounded-xl border border-slate-200 hover:border-red-400 bg-slate-50 hover:bg-rose-50/40 overflow-hidden flex items-center justify-center cursor-pointer transition disabled:opacity-60"
                        >
                          {uploadingProductId === p._id ? (
                            <Loader2 className="w-4 h-4 text-[#DC2626] animate-spin" />
                          ) : p.image ? (
                            <>
                              <img
                                src={p.image}
                                alt={p.title}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute inset-0 bg-slate-900/50 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <Camera className="w-3.5 h-3.5" />
                              </span>
                            </>
                          ) : (
                            <span className="flex flex-col items-center justify-center text-slate-300 group-hover:text-[#DC2626] transition-colors">
                              <ImageIcon className="w-4 h-4" />
                            </span>
                          )}
                        </button>
                      </td>

                      <td className="py-3 px-2.5 max-w-[260px]">
                        <p className="font-bold text-slate-900 uppercase leading-tight truncate">
                          {p.title}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                          {productSlug}
                        </p>
                      </td>

                      <td className="py-3 px-2.5 whitespace-nowrap">
                        <span className="inline-block px-2.5 py-0.5 rounded-full border border-purple-200 bg-purple-50/70 text-purple-700 text-[11px] font-bold">
                          {p.brand || "Generic"}
                        </span>
                      </td>

                      <td className="py-3 px-2.5 whitespace-nowrap">
                        <p className="text-[11px] text-slate-500 leading-tight">
                          {p.category || "Uncategorized"}
                        </p>
                        <div className="flex items-center gap-1 mt-1">
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              isLow
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isLow ? "bg-rose-500" : "bg-emerald-500"
                              }`}
                            />
                            {p.stock}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 mt-1">
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-emerald-200 bg-emerald-50/60 text-emerald-700 text-[9px] font-bold">
                            <Globe className="w-2.5 h-2.5" />
                            Web
                          </span>
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-purple-200 bg-purple-50/60 text-purple-700 text-[9px] font-bold">
                            <Smartphone className="w-2.5 h-2.5" />
                            App
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-2.5 text-right whitespace-nowrap font-extrabold text-blue-700 tabular-nums">
                        {fmtBDT(rates.ic)}
                      </td>

                      <td className="py-3 px-2.5 text-right whitespace-nowrap tabular-nums">
                        <p className="font-extrabold text-slate-900">
                          {fmtBDT(rates.purchase)}
                        </p>
                        <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[9px] font-bold mt-0.5">
                          +{rates.purchasePct}%
                        </span>
                      </td>

                      <td className="py-3 px-2.5 text-right whitespace-nowrap tabular-nums">
                        <p className="font-extrabold text-slate-900">
                          {fmtBDT(rates.wholesale)}
                        </p>
                        <span className="inline-block px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 text-[9px] font-bold mt-0.5">
                          +{rates.wholesalePct}%
                        </span>
                      </td>

                      <td className="py-3 px-2.5 text-right whitespace-nowrap tabular-nums">
                        <p className="font-extrabold text-[#DC2626]">
                          {fmtBDT(rates.retail)}
                        </p>
                        <span className="inline-block px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[9px] font-bold mt-0.5">
                          +{rates.retailPct}%
                        </span>
                      </td>

                      <td className="py-3 pl-2.5 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="View Product"
                            onClick={() => setViewProduct(p)}
                            className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Update Stock"
                            onClick={() => {
                              setStockTarget(p);
                              setStockInput(String(p.stock));
                            }}
                            className="w-7 h-7 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center cursor-pointer"
                          >
                            <Box className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Edit Product"
                            onClick={() => openEditModal(p)}
                            className="w-7 h-7 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-600 flex items-center justify-center cursor-pointer"
                          >
                            <SquarePen className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete Product"
                            onClick={() => setDeleteTarget(p)}
                            className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#DC2626] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {pagination.paginatedItems.map((p) => {
            const rates = computeRates(p);
            return (
              <div
                key={p._id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-md border border-blue-200 bg-blue-50/70 text-blue-700 font-mono text-[10px] font-bold">
                    {p.sku}
                  </span>
                  <span className="px-2 py-0.5 rounded-full border border-purple-200 bg-purple-50/70 text-purple-700 text-[10px] font-bold">
                    {p.brand}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRowImageTrigger(p)}
                  disabled={uploadingProductId === p._id}
                  title={
                    p.image
                      ? "Click to replace product image"
                      : "Click to upload product image"
                  }
                  className="group relative w-full h-28 rounded-xl border border-slate-200 hover:border-red-400 bg-rose-50/30 overflow-hidden flex items-center justify-center text-rose-300 cursor-pointer transition"
                >
                  {uploadingProductId === p._id ? (
                    <Loader2 className="w-6 h-6 text-[#DC2626] animate-spin" />
                  ) : p.image ? (
                    <>
                      <img
                        src={p.image}
                        alt={p.title}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-slate-900/45 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1 text-[11px] font-bold transition-opacity">
                        <Camera className="w-4 h-4" />
                        Change
                      </span>
                    </>
                  ) : (
                    <span className="flex flex-col items-center gap-1 text-slate-400 group-hover:text-[#DC2626] transition-colors">
                      <Upload className="w-5 h-5" />
                      <span className="text-[10px] font-semibold">Upload Image</span>
                    </span>
                  )}
                </button>
                <div>
                  <p className="text-xs font-extrabold text-slate-900 line-clamp-2">
                    {p.title}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {p.category} • Stock: {p.stock} {p.unit}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                  <div>
                    <p className="text-slate-400 text-[10px]">Purchase</p>
                    <p className="font-bold text-slate-800">
                      {fmtBDT(rates.purchase)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400 text-[10px]">Retail</p>
                    <p className="font-black text-[#DC2626]">
                      {fmtBDT(rates.retail)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {!productsQuery.isPending && filteredProducts.length > 0 ? (
        <TablePagination
          currentPage={pagination.currentPage}
          pageSize={pagination.pageSize}
          totalItems={pagination.totalItems}
          onPageChange={pagination.setCurrentPage}
          onPageSizeChange={pagination.setPageSize}
          itemLabel="products"
        />
      ) : null}

      {/* Add / Edit Product Modal */}
      <Dialog
        open={addOpen}
        onOpenChange={(open) => {
          setAddOpen(open);
          if (!open) setEditingProduct(null);
        }}
      >
        <DialogContent className="sm:max-w-[700px] w-[96vw] max-h-[92vh] overflow-y-auto rounded-2xl p-5 sm:p-6">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="flex items-center gap-2.5 text-base font-extrabold text-slate-900">
              <span className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center">
                {editingProduct ? (
                  <SquarePen className="w-4 h-4" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
              </span>
              <span>{editingProduct ? "Edit Product" : "Add New Product"}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              {editingProduct
                ? `Modify details for "${editingProduct.title}"`
                : "Create and publish a new product in the store catalog."}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) {
                toast.error("Product Name is required");
                return;
              }
              if (!buyingPrice && !icRate) {
                toast.error("Buying Price or IC Rate is required");
                return;
              }
              if (editingProduct) {
                updateProductMutation.mutate();
              } else {
                createMutation.mutate();
              }
            }}
            className="space-y-4 text-xs pt-1"
          >
            {/* Product Image Upload */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="font-extrabold text-slate-800 text-xs">
                  Product Image (পণ্যের ছবি)
                </label>
                <span className="text-[10px] text-slate-400">
                  JPG, PNG, WebP • Max 5 MB
                </span>
              </div>
              <input
                ref={addImageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleAddImageChange}
                className="hidden"
              />
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (addImageInputRef.current) {
                      addImageInputRef.current.value = "";
                      addImageInputRef.current.click();
                    }
                  }}
                  disabled={imageProcessing}
                  className="relative w-24 h-24 shrink-0 rounded-xl border-2 border-dashed border-slate-300 hover:border-red-400 bg-white overflow-hidden flex flex-col items-center justify-center gap-1 text-slate-400 hover:text-[#DC2626] cursor-pointer transition"
                >
                  {imageProcessing ? (
                    <Loader2 className="w-5 h-5 animate-spin text-[#DC2626]" />
                  ) : imageData ? (
                    <img
                      src={imageData}
                      alt="Product preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <Upload className="w-5 h-5" />
                      <span className="text-[10px] font-bold">Upload</span>
                    </>
                  )}
                </button>
                <div className="flex-1 w-full space-y-2">
                  <Input
                    value={imageData.startsWith("data:") ? "" : imageData}
                    onChange={(e) => setImageData(e.target.value)}
                    placeholder="Or paste an image URL (https://...)"
                    className="h-9 rounded-xl bg-white"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (addImageInputRef.current) {
                          addImageInputRef.current.value = "";
                          addImageInputRef.current.click();
                        }
                      }}
                      className="h-8 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {imageData ? "Replace Image" : "Choose File"}
                    </Button>
                    {imageData ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setImageData("")}
                        className="h-8 rounded-lg text-[11px] font-bold text-rose-600 border-rose-200 hover:bg-rose-50 cursor-pointer inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        Remove
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            {/* Name & Slug */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Product Name <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  required
                  value={name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setName(val);
                    setSlug(toSlug(val));
                  }}
                  placeholder="Enter product name"
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  URL Slug <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="auto-generated-slug"
                  className="h-10 rounded-xl font-mono"
                />
              </div>
            </div>

            {/* Category & Classification */}
            <div className="rounded-xl border border-rose-100 bg-rose-50/30 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-800 text-xs">
                  Category &amp; Classification (ক্যাটাগরি ও ব্র্যান্ড)
                </span>
                <span className="text-[10px] text-slate-400">
                  All selections are optional
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  value={mainCategory}
                  onChange={(e) => setMainCategory(e.target.value)}
                  className="h-9 px-2 rounded-xl border border-slate-200 bg-white text-[11px]"
                >
                  <option value="">Main Category</option>
                  {mainCategories.map((c) => (
                    <option key={c._id} value={c.title}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={subCategory}
                  onChange={(e) => setSubCategory(e.target.value)}
                  className="h-9 px-2 rounded-xl border border-slate-200 bg-white text-[11px]"
                >
                  <option value="">Subcategory</option>
                  {subCategories.map((c) => (
                    <option key={c._id} value={c.title}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={childCategory}
                  onChange={(e) => setChildCategory(e.target.value)}
                  className="h-9 px-2 rounded-xl border border-slate-200 bg-white text-[11px]"
                >
                  <option value="">Child Category</option>
                  {childCategories.map((c) => (
                    <option key={c._id} value={c.title}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="h-9 px-2 rounded-xl border border-slate-200 bg-white text-[11px]"
                >
                  <option value="">Select Brand</option>
                  {brands.map((b) => (
                    <option key={b._id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Part No & Video */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Part Number (পার্ট নম্বর)
                </label>
                <Input
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="e.g., PN-10492 or OFM-089"
                  className="h-10 rounded-xl font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Product Video Link (ভিডিও লিংক)
                </label>
                <Input
                  value={videoLink}
                  onChange={(e) => setVideoLink(e.target.value)}
                  placeholder="https://youtube.com/watch?v=... or Vimeo"
                  className="h-10 rounded-xl"
                />
              </div>
            </div>

            {/* Pricing & Auto Calculation */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 space-y-3">
              <p className="font-extrabold text-slate-800 text-xs">
                Pricing &amp; Auto-Calculation (মূল্য ও স্বয়ংক্রিয় হিসাব)
              </p>

              {/* IC Rate */}
              <div className="rounded-xl border-2 border-blue-200 bg-blue-50/40 p-3 space-y-1.5">
                <label className="font-bold text-blue-900 block text-[11px]">
                  IC Rate (আইসি রেট) — Base Rate
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-blue-600">
                    ৳
                  </span>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={icRate}
                    onChange={(e) => setIcRate(e.target.value)}
                    placeholder="e.g. 500"
                    className="h-10 pl-7 rounded-xl bg-white border-blue-200 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Buying Price */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-amber-900 text-[11px]">
                      Buying Price (ক্রয় মূল্য) *
                    </label>
                    <button
                      type="button"
                      onClick={() => applyIcMarkup(setBuyingPrice, "percent", 20)}
                      className="text-[10px] font-bold text-amber-700 hover:underline cursor-pointer"
                    >
                      +20%
                    </button>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={buyingPrice}
                    onChange={(e) => setBuyingPrice(e.target.value)}
                    placeholder="Cost price"
                    className="h-9 rounded-xl bg-white"
                  />
                </div>

                {/* Wholesale Price */}
                <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-purple-900 text-[11px]">
                      Wholesale Price (পাইকারি মূল্য)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        applyIcMarkup(setWholesalePrice, "percent", 35)
                      }
                      className="text-[10px] font-bold text-purple-700 hover:underline cursor-pointer"
                    >
                      +35%
                    </button>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={wholesalePrice}
                    onChange={(e) => setWholesalePrice(e.target.value)}
                    placeholder="Wholesale price"
                    className="h-9 rounded-xl bg-white"
                  />
                </div>

                {/* Retail Price */}
                <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-rose-900 text-[11px]">
                      Retail Price (খুচরা বিক্রয় মূল্য) *
                    </label>
                    <button
                      type="button"
                      onClick={() => applyIcMarkup(setRetailPrice, "percent", 45)}
                      className="text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                    >
                      +45%
                    </button>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={retailPrice}
                    onChange={(e) => setRetailPrice(e.target.value)}
                    placeholder="Retail price"
                    className="h-9 rounded-xl bg-white"
                  />
                </div>

                {/* Discount Price */}
                <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                  <label className="font-bold text-slate-700 text-[11px] block">
                    Discounted Sell Price (অফার মূল্য)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={discountPrice}
                    onChange={(e) => setDiscountPrice(e.target.value)}
                    placeholder="Optional"
                    className="h-9 rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block text-[11px]">
                  Stock Quantity (স্টক পরিমাণ - ঐচ্ছিক)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  placeholder="e.g. 50 (Optional)"
                  className="h-9 rounded-xl bg-white"
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write product details, specifications, features..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs resize-none focus:outline-none focus:border-red-400"
              />
            </div>

            {/* Platform Display Channels */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
              <p className="font-extrabold text-slate-800 text-xs">
                Platform Display Channels (প্রদর্শনের প্ল্যাটফর্ম)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowOnWeb((v) => !v)}
                  className={`flex items-center justify-between p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    showOnWeb
                      ? "border-emerald-300 bg-emerald-50/50"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <span className="inline-flex items-center gap-2 font-bold text-slate-800">
                    <Globe className="w-4 h-4 text-emerald-600" />
                    Show on Website
                  </span>
                  <span
                    className={`w-9 h-5 rounded-full flex items-center px-0.5 transition ${
                      showOnWeb ? "bg-emerald-600 justify-end" : "bg-slate-300 justify-start"
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowOnApp((v) => !v)}
                  className={`flex items-center justify-between p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    showOnApp
                      ? "border-purple-300 bg-purple-50/50"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <span className="inline-flex items-center gap-2 font-bold text-slate-800">
                    <Smartphone className="w-4 h-4 text-purple-600" />
                    Show on Mobile Apps
                  </span>
                  <span
                    className={`w-9 h-5 rounded-full flex items-center px-0.5 transition ${
                      showOnApp ? "bg-purple-600 justify-end" : "bg-slate-300 justify-start"
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                  </span>
                </button>
              </div>
            </div>

            {/* Visibility & Tags */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Visibility
                </label>
                <select
                  value={visibility}
                  onChange={(e) =>
                    setVisibility(e.target.value as "ACTIVE" | "INACTIVE")
                  }
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Tags (comma separated)
                </label>
                <Input
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="e.g. featured, bazar"
                  className="h-10 rounded-xl"
                />
              </div>
            </div>

            <DialogFooter className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 sm:justify-between">
              <span className="text-[11px] text-slate-400 truncate max-w-[260px]">
                {editingProduct ? `Editing: ${editingProduct.title}` : ""}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setAddOpen(false);
                    setEditingProduct(null);
                  }}
                  className="rounded-xl cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    createMutation.isPending || updateProductMutation.isPending
                  }
                  className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {editingProduct
                      ? updateProductMutation.isPending
                        ? "Updating..."
                        : "Update Product"
                      : createMutation.isPending
                        ? "Creating..."
                        : "Create Product"}
                  </span>
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick View Product Modal */}
      <Dialog
        open={viewProduct !== null}
        onOpenChange={(open) => {
          if (!open) setViewProduct(null);
        }}
      >
        <DialogContent className="sm:max-w-[740px] w-[96vw] max-h-[92vh] overflow-y-auto rounded-2xl p-5 sm:p-6">
          <DialogHeader className="pb-3 border-b border-rose-100">
            <div className="flex items-start justify-between gap-3 pr-6">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center shrink-0 mt-0.5">
                  <Eye className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <DialogTitle className="text-base font-extrabold text-slate-900 uppercase leading-tight truncate">
                    {viewProduct?.title}
                  </DialogTitle>
                  <DialogDescription className="font-mono text-[11px] text-slate-400 mt-0.5 truncate">
                    /{viewProduct ? toSlug(viewProduct.title) : ""}
                  </DialogDescription>
                </div>
              </div>
              {viewProduct ? (
                <span
                  className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    viewProduct.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-slate-600 border-slate-200"
                  }`}
                >
                  {viewProduct.status === "ACTIVE" ? "Active" : "Inactive"}
                </span>
              ) : null}
            </div>
          </DialogHeader>

          {viewProduct ? (
            (() => {
              const rates = computeRates(viewProduct);
              return (
                <div className="space-y-4 text-xs pt-1">
                  {/* Top Split: Image Left, Details Right */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="relative h-56 w-full rounded-2xl border border-rose-100 bg-rose-50/40 overflow-hidden flex items-center justify-center">
                      {viewProduct.image ? (
                        <img
                          src={viewProduct.image}
                          alt={viewProduct.title}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1.5 text-rose-300">
                          <ImageIcon className="w-10 h-10" />
                          <span className="text-[11px] text-slate-400 font-medium">
                            No image available
                          </span>
                        </div>
                      )}
                      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={uploadingProductId === viewProduct._id}
                          onClick={() => handleRowImageTrigger(viewProduct)}
                          className="h-7 px-2.5 rounded-lg bg-white/95 hover:bg-white border border-slate-200 shadow-xs text-[11px] font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          {viewProduct.image ? "Replace" : "Upload"}
                        </button>
                        {viewProduct.image ? (
                          <button
                            type="button"
                            disabled={uploadingProductId === viewProduct._id}
                            onClick={() =>
                              updateImageMutation.mutate({
                                id: viewProduct._id,
                                image: "",
                              })
                            }
                            className="h-7 px-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-xs text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-blue-900">
                            Part Number (পার্ট নম্বর):
                          </span>
                          <span className="px-2 py-0.5 rounded-md border border-blue-200 bg-white text-blue-700 font-mono text-[11px] font-bold">
                            {viewProduct.sku}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span>Video Link:</span>
                          <span>Not provided</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                          <p className="text-[10px] text-slate-400">Main Category</p>
                          <p className="font-bold text-slate-800 truncate mt-0.5">
                            {viewProduct.category || "None"}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                          <p className="text-[10px] text-slate-400">Subcategory</p>
                          <p className="font-bold text-slate-800 truncate mt-0.5">
                            None
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                          <p className="text-[10px] text-slate-400">Child Category</p>
                          <p className="font-bold text-slate-800 truncate mt-0.5">
                            None
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                          <p className="text-[10px] text-slate-400">Brand</p>
                          <p className="font-bold text-slate-800 truncate mt-0.5">
                            {viewProduct.brand || "Generic"}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                          <p className="text-[10px] text-slate-400">Stock Status</p>
                          <p className="font-bold text-slate-900 mt-0.5">
                            {viewProduct.stock} in stock
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-blue-50/30 p-2.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-600">
                          Display Channels:
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                            <Globe className="w-3 h-3" />
                            Website
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-purple-200 bg-purple-50 text-purple-700 text-[10px] font-bold">
                            <Smartphone className="w-3 h-3" />
                            Mobile App
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {viewProduct.sku ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-100 text-rose-700 text-[10px] font-bold">
                            #{viewProduct.sku}
                          </span>
                        ) : null}
                        {viewProduct.brand ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-100 text-rose-700 text-[10px] font-bold">
                            #{viewProduct.brand}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Pricing Breakdown */}
                  <div className="rounded-2xl border border-rose-100 bg-rose-50/20 p-3.5 space-y-2.5">
                    <p className="font-extrabold text-slate-800 text-xs">
                      Pricing Breakdown (মূল্য বিবরণ)
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3">
                        <p className="text-[10px] font-bold text-amber-800">
                          Buying Price (ক্রয়)
                        </p>
                        <p className="text-sm font-black text-slate-900 mt-1 tabular-nums">
                          {fmtBDT(rates.purchase)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3">
                        <p className="text-[10px] font-bold text-blue-800">
                          IC Rate (আইসি রেট)
                        </p>
                        <p className="text-sm font-black text-slate-900 mt-1 tabular-nums">
                          {fmtBDT(rates.ic)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-3">
                        <p className="text-[10px] font-bold text-purple-800">
                          Wholesale Price (পাইকারি)
                        </p>
                        <p className="text-sm font-black text-slate-900 mt-1 tabular-nums">
                          {fmtBDT(rates.wholesale)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3">
                        <p className="text-[10px] font-bold text-rose-800">
                          Retail Price (খুচরা)
                        </p>
                        <p className="text-sm font-black text-slate-900 mt-1 tabular-nums">
                          {fmtBDT(rates.retail)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-1">
                    <p className="font-extrabold text-slate-800 text-xs">
                      Product Description
                    </p>
                    <p className="text-slate-600 text-xs">
                      {viewProduct.title} | Part No: {viewProduct.sku} | Brand:{" "}
                      {viewProduct.brand || "Generic"}
                    </p>
                  </div>
                </div>
              );
            })()
          ) : null}

          <DialogFooter className="pt-3 border-t border-slate-100 gap-2 flex-wrap">
            <Button
              type="button"
              variant="outline"
              onClick={() => setViewProduct(null)}
              className="rounded-xl cursor-pointer"
            >
              Close
            </Button>
            {viewProduct ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setStockTarget(viewProduct);
                    setStockInput(String(viewProduct.stock));
                  }}
                  className="rounded-xl border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Box className="w-3.5 h-3.5" />
                  Manage Stock
                </Button>
                <Button
                  type="button"
                  onClick={() => openEditModal(viewProduct)}
                  className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <SquarePen className="w-3.5 h-3.5" />
                  Edit Product
                </Button>
              </>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Product Confirmation Modal */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleteProductMutation.isPending) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <span className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center">
                <Trash2 className="w-4 h-4" />
              </span>
              <span>Delete Product</span>
            </DialogTitle>
            <DialogDescription className="text-xs pt-1">
              Are you sure you want to delete{" "}
              <strong className="text-slate-900">{deleteTarget?.title}</strong>{" "}
              (<span className="font-mono">{deleteTarget?.sku}</span>)? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={deleteProductMutation.isPending}
              onClick={() => setDeleteTarget(null)}
              className="rounded-xl cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={deleteProductMutation.isPending}
              onClick={() => {
                if (deleteTarget) {
                  deleteProductMutation.mutate(deleteTarget._id);
                }
              }}
              className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              {deleteProductMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>
                {deleteProductMutation.isPending ? "Deleting..." : "Delete"}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Stock Adjustment Modal */}
      <Dialog
        open={stockTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStockTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-xs rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold">
              Update Stock
            </DialogTitle>
            <DialogDescription className="text-xs">
              {stockTarget?.title} ({stockTarget?.sku})
            </DialogDescription>
          </DialogHeader>
          <Input
            type="number"
            min={0}
            value={stockInput}
            onChange={(e) => setStockInput(e.target.value)}
            className="h-10 rounded-xl font-bold"
          />
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStockTarget(null)}
              className="rounded-xl cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={updateStockMutation.isPending}
              onClick={() => {
                if (!stockTarget) return;
                updateStockMutation.mutate({
                  id: stockTarget._id,
                  stock: Math.max(0, Number(stockInput || 0)),
                });
              }}
              className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
            >
              Save Stock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

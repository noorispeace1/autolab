"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Barcode,
  Box,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  LayoutGrid,
  Link2,
  List,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingCart,
  Store,
  Tag,
  Trash2,
  Truck,
  User,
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
import { adminApi } from "@/lib/admin-api";
import { DesktopCategoriesMegaMenu } from "@/components/layout/hamburger-menu";
import { PosItemDetailsSheet } from "@/components/admin/pos-item-details-sheet";
import type { Category } from "@/types/catalog";
import type {
  AdminBranch,
  AdminCustomer,
  AdminOrder,
  AdminProduct,
  AdminZoneRecord,
} from "@/types/admin";

type RateMode = "retail" | "wholesale";
type DeliveryMode = "counter" | "inside_dhaka" | "outside_dhaka";
type ViewMode = "list" | "grid";
type PaymentUiKey =
  | "cash_counter"
  | "bkash"
  | "nagad"
  | "cod"
  | "card"
  | "bank";
type PaymentStatusKey = "PAID" | "PARTIAL" | "UNPAID";

interface CartLineItem {
  id: string; // product._id or custom-${timestamp}
  productId: string | null; // null for custom items
  sku: string;
  title: string;
  brand: string;
  qty: number;
  maxStock: number | null; // null for custom items
  retailPrice: number;
  wholesalePrice: number;
  buyingPrice: number;
  customUnitPrice: number | null; // set when user manually overrides rate
  isCustom: boolean;
}

interface CompletedReceipt {
  orderNumbers: string[];
  createdAt: string;
  branchName: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  zoneName: string;
  deliveryModeLabel: string;
  rateMode: RateMode;
  channel: AdminOrder["channel"];
  paymentMethod: AdminOrder["paymentMethod"];
  paymentMethodLabel: string;
  paymentStatus: PaymentStatusKey;
  txnRef: string;
  items: Array<{
    sku: string;
    title: string;
    qty: number;
    unitPrice: number;
    total: number;
    isCustom: boolean;
  }>;
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  grandTotal: number;
  paidAmount: number;
  dueAmount: number;
  changeAmount: number;
  notes: string;
  hadCustomItems: boolean;
}

interface PosOrderCreatorProps {
  branchId: string;
  branches: AdminBranch[];
  onBack: () => void;
  onDataChanged: () => void;
}

const DELIVERY_MODES: Array<{
  key: DeliveryMode;
  label: string;
  charge: number;
  icon: React.ComponentType<{ className?: string }>;
}> = [
    { key: "counter", label: "Shop Counter", charge: 0, icon: Store },
    { key: "inside_dhaka", label: "Inside Dhaka", charge: 120, icon: Truck },
    { key: "outside_dhaka", label: "Outside Dhaka", charge: 200, icon: Package },
  ];

const PAYMENT_METHOD_OPTIONS: Array<{
  key: PaymentUiKey;
  label: string;
  backendMethod: AdminOrder["paymentMethod"];
}> = [
    { key: "cash_counter", label: "Cash (Counter)", backendMethod: "CASH" },
    { key: "bkash", label: "bKash", backendMethod: "BKASH" },
    { key: "nagad", label: "Nagad", backendMethod: "NAGAD" },
    { key: "cod", label: "Cash On Delv.", backendMethod: "DUE" },
    { key: "card", label: "Card / Machine", backendMethod: "BANK" },
    { key: "bank", label: "Bank Transfer", backendMethod: "BANK" },
  ];

const QUICK_CASH_NOTES = [500, 1000, 1500, 2000, 5000];
const QUICK_CASH_ADDS = [50, 100, 500];

const fmtPrice = (value: number) => {
  const num = Number(value || 0);
  return `৳${num.toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
};

const normalizePhone = (phone: string) => phone.replace(/\D/g, "");

const isValidBdPhone = (phone: string) => {
  const digits = normalizePhone(phone);
  return /^01[3-9]\d{8}$/.test(digits);
};

function resolveZoneLocally(
  address: string,
  customZones: AdminZoneRecord[],
  divisionZones: AdminZoneRecord[]
): AdminZoneRecord | null {
  const addr = address.trim().toLowerCase();
  if (addr.length < 2) return null;

  const ordered = [...customZones, ...divisionZones];
  for (const zone of ordered) {
    const districts = zone.districts
      .split(",")
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);
    const matchesDistrict = districts.some((d) => {
      if (/^[a-z0-9.\s']+$/i.test(d)) {
        const escaped = d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(addr);
      }
      return addr.includes(d);
    });
    if (
      matchesDistrict ||
      addr.includes(zone.name.toLowerCase()) ||
      (zone.bnName ? addr.includes(zone.bnName.toLowerCase()) : false)
    ) {
      return zone;
    }
  }
  return null;
}

export function PosOrderCreator({
  branchId,
  branches,
  onBack,
  onDataChanged,
}: PosOrderCreatorProps) {
  const queryClient = useQueryClient();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const categoryRailRef = useRef<HTMLDivElement>(null);
  const paidInputRef = useRef<HTMLInputElement>(null);

  // Filter & Catalog UI state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);

  // Customer & Order Settings state
  const [rateMode, setRateMode] = useState<RateMode>("retail");
  const [channel, setChannel] = useState<AdminOrder["channel"]>("pos");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [selectedZoneId, setSelectedZoneId] = useState("auto");
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>("counter");
  const [useZoneCharge, setUseZoneCharge] = useState(false);

  // Cart & Payment state
  const [cart, setCart] = useState<CartLineItem[]>([]);
  const [discountInput, setDiscountInput] = useState("");
  const [deliveryFeeOverride, setDeliveryFeeOverride] = useState<string | null>(
    null
  );
  const [paymentMethodKey, setPaymentMethodKey] =
    useState<PaymentUiKey>("cash_counter");
  const [paidAmountInput, setPaidAmountInput] = useState<string>("");
  const [paidTouched, setPaidTouched] = useState(false);
  const [txnRef, setTxnRef] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState("");
  const [inspectItem, setInspectItem] = useState<CartLineItem | null>(null);

  // Dialogs
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customForm, setCustomForm] = useState({
    title: "",
    sku: "",
    qty: "1",
    unitPrice: "",
    buyingPrice: "",
  });
  const [receipt, setReceipt] = useState<CompletedReceipt | null>(null);
  const [phoneTouched, setPhoneTouched] = useState(false);

  // --- Live Data Queries (TanStack Query) ---
  const productsQuery = useQuery({
    queryKey: ["admin", "products", branchId],
    queryFn: () => adminApi.getProducts(branchId),
  });

  const categoriesQuery = useQuery({
    queryKey: ["admin", "categories", "all"],
    queryFn: () => adminApi.getCategories(),
  });

  const zonesQuery = useQuery({
    queryKey: ["admin", "zones", "active"],
    queryFn: () => adminApi.getZones({ activeOnly: true }),
    staleTime: 5 * 60 * 1000,
  });

  // Debounce shipping address before calling backend zone resolver
  const [debouncedAddress, setDebouncedAddress] = useState("");
  useEffect(() => {
    const trimmed = shippingAddress.trim();
    const timer = window.setTimeout(() => {
      setDebouncedAddress(trimmed);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [shippingAddress]);

  const zoneResolveQuery = useQuery({
    queryKey: ["admin", "zones", "resolve", debouncedAddress],
    queryFn: () => adminApi.resolveZone(debouncedAddress),
    enabled: selectedZoneId === "auto" && debouncedAddress.length >= 3,
    staleTime: 60 * 1000,
  });

  const customersQuery = useQuery({
    queryKey: ["admin", "customers", "all"],
    queryFn: () => adminApi.getCustomers("all"),
  });

  const dealersQuery = useQuery({
    queryKey: ["admin", "dealers"],
    queryFn: () => adminApi.getDealers(),
  });

  const dealerSettingsQuery = useQuery({
    queryKey: ["admin", "dealer-settings"],
    queryFn: () => adminApi.getDealerSettings(),
  });

  const products = useMemo(
    () => productsQuery.data ?? [],
    [productsQuery.data]
  );
  const zones = useMemo(() => zonesQuery.data ?? [], [zonesQuery.data]);
  const divisionZones = useMemo(
    () => zones.filter((z) => z.type === "DIVISION" || z.code.startsWith("DIV-")),
    [zones]
  );
  const customZones = useMemo(
    () => zones.filter((z) => z.type !== "DIVISION" && !z.code.startsWith("DIV-")),
    [zones]
  );
  const defaultDivisionZone = useMemo(
    () =>
      zones.find((z) => z.isDefault) ??
      divisionZones[0] ??
      zones[0] ??
      null,
    [zones, divisionZones]
  );
  const customers = useMemo(
    () => customersQuery.data ?? [],
    [customersQuery.data]
  );
  const dealers = useMemo(() => dealersQuery.data ?? [], [dealersQuery.data]);

  const overrideMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ov of dealerSettingsQuery.data?.productOverrides ?? []) {
      if (ov.wholesalePrice && ov.wholesalePrice > 0) {
        map[ov.productId] = ov.wholesalePrice;
      }
    }
    return map;
  }, [dealerSettingsQuery.data]);

  const getWholesalePrice = (product: AdminProduct): number => {
    const override = overrideMap[product._id];
    if (override && override > 0) return override;
    // Matches AutoLab Dealer Settings default formula (8% below retail)
    return Math.round(product.sellingPrice * 0.92 * 100) / 100;
  };

  // --- Dynamic Category Pills ---
  const categoryChips = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];

    for (const cat of categoriesQuery.data ?? []) {
      const upper = cat.title.trim().toUpperCase();
      if (upper && !seen.has(upper)) {
        seen.add(upper);
        list.push(upper);
      }
    }
    for (const p of products) {
      const upper = (p.category || "").trim().toUpperCase();
      if (upper && !seen.has(upper)) {
        seen.add(upper);
        list.push(upper);
      }
    }
    return list;
  }, [categoriesQuery.data, products]);

  // --- Filtered Products ---
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (p.status !== "ACTIVE") return false;
      if (selectedCategory !== "ALL") {
        const prodCat = (p.category || "").trim().toUpperCase();
        if (prodCat !== selectedCategory) return false;
      }
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, selectedCategory]);

  // --- Auto-detect Regional Zone (Bangladesh Divisions + Custom Zones) from backend ---
  const resolvedZonePayload = zoneResolveQuery.data;
  const trimmedAddress = shippingAddress.trim().toLowerCase();
  let zoneResolution: {
    zone: AdminZoneRecord | null;
    matchedBy: "MANUAL" | "AUTO" | "DEFAULT";
  };

  if (selectedZoneId !== "auto") {
    zoneResolution = {
      zone: zones.find((z) => z._id === selectedZoneId) ?? null,
      matchedBy: "MANUAL",
    };
  } else if (
    trimmedAddress.length >= 3 &&
    trimmedAddress === debouncedAddress.toLowerCase() &&
    resolvedZonePayload
  ) {
    zoneResolution = resolvedZonePayload.zone
      ? { zone: resolvedZonePayload.zone, matchedBy: "AUTO" }
      : {
        zone: resolvedZonePayload.defaultZone ?? defaultDivisionZone,
        matchedBy: "DEFAULT",
      };
  } else {
    const localMatch = resolveZoneLocally(
      trimmedAddress,
      customZones,
      divisionZones
    );
    zoneResolution = localMatch
      ? { zone: localMatch, matchedBy: "AUTO" }
      : { zone: defaultDivisionZone, matchedBy: "DEFAULT" };
  }

  const detectedZone = zoneResolution.zone;

  // --- Smart Customer / Dealer Lookup by Phone ---
  const phoneMatches = useMemo(() => {
    const digits = normalizePhone(customerPhone);
    if (digits.length < 5) return [];

    const matches: Array<{
      id: string;
      name: string;
      phone: string;
      address: string;
      due: number;
      kind: "dealer" | AdminCustomer["type"];
      label: string;
    }> = [];

    for (const d of dealers) {
      if (normalizePhone(d.phone).includes(digits)) {
        matches.push({
          id: `dlr-${d._id}`,
          name: d.shopName || d.name,
          phone: d.phone,
          address: [d.address, d.district].filter(Boolean).join(", "),
          due: d.dueBalance,
          kind: "dealer",
          label: "Dealer",
        });
      }
    }

    for (const c of customers) {
      if (normalizePhone(c.phone).includes(digits)) {
        matches.push({
          id: `cus-${c._id}`,
          name: c.name,
          phone: c.phone,
          address: c.address,
          due: c.dueAmount,
          kind: c.type,
          label: c.type.charAt(0).toUpperCase() + c.type.slice(1),
        });
      }
    }

    return matches.slice(0, 4);
  }, [customerPhone, customers, dealers]);

  const exactMatchedContact = useMemo(() => {
    const digits = normalizePhone(customerPhone);
    if (digits.length < 10) return null;
    return phoneMatches.find((m) => normalizePhone(m.phone) === digits) ?? null;
  }, [customerPhone, phoneMatches]);

  // --- Cart Calculations ---
  const getEffectiveUnitPrice = (item: CartLineItem): number => {
    if (item.customUnitPrice !== null) return item.customUnitPrice;
    return rateMode === "wholesale" ? item.wholesalePrice : item.retailPrice;
  };

  const subtotal = useMemo(
    () =>
      Math.round(
        cart.reduce((sum, item) => {
          const price =
            item.customUnitPrice !== null
              ? item.customUnitPrice
              : rateMode === "wholesale"
                ? item.wholesalePrice
                : item.retailPrice;
          return sum + price * item.qty;
        }, 0) * 100
      ) / 100,
    [cart, rateMode]
  );

  const activePaymentOption =
    PAYMENT_METHOD_OPTIONS.find((m) => m.key === paymentMethodKey) ??
    PAYMENT_METHOD_OPTIONS[0];
  const paymentMethod = activePaymentOption.backendMethod;

  const discountAmount = useMemo(() => {
    const raw = Math.max(0, Number(discountInput || 0));
    if (!Number.isFinite(raw) || raw === 0 || subtotal === 0) return 0;
    return Math.round(Math.min(subtotal, raw) * 100) / 100;
  }, [discountInput, subtotal]);

  const activeDeliveryConfig =
    DELIVERY_MODES.find((m) => m.key === deliveryMode) ?? DELIVERY_MODES[0];

  const defaultDeliveryCharge = useMemo(() => {
    if (deliveryMode === "counter") return 0;
    if (useZoneCharge && detectedZone) return detectedZone.deliveryCharge;
    return activeDeliveryConfig.charge;
  }, [deliveryMode, useZoneCharge, detectedZone, activeDeliveryConfig]);

  const deliveryCharge = useMemo(() => {
    if (deliveryFeeOverride === null) return defaultDeliveryCharge;
    const parsed = Number(deliveryFeeOverride);
    return Number.isFinite(parsed)
      ? Math.max(0, Math.round(parsed * 100) / 100)
      : 0;
  }, [deliveryFeeOverride, defaultDeliveryCharge]);

  const grandTotal = useMemo(
    () =>
      Math.max(
        0,
        Math.round((subtotal - discountAmount + deliveryCharge) * 100) / 100
      ),
    [subtotal, discountAmount, deliveryCharge]
  );

  const effectivePaidAmount = useMemo(() => {
    if (paidTouched) {
      const parsed = Number(paidAmountInput);
      return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    }
    return paymentMethodKey === "cod" ? 0 : grandTotal;
  }, [paidTouched, paidAmountInput, paymentMethodKey, grandTotal]);

  const paymentStatus: PaymentStatusKey = useMemo(() => {
    if (grandTotal <= 0 || effectivePaidAmount >= grandTotal) return "PAID";
    if (effectivePaidAmount > 0) return "PARTIAL";
    return "UNPAID";
  }, [grandTotal, effectivePaidAmount]);

  const dueAmount = Math.max(
    0,
    Math.round((grandTotal - effectivePaidAmount) * 100) / 100
  );
  const changeAmount = Math.max(
    0,
    Math.round((effectivePaidAmount - grandTotal) * 100) / 100
  );
  const totalCartQty = cart.reduce((sum, item) => sum + item.qty, 0);

  const cartQtyMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cart) {
      if (item.productId) map[item.productId] = item.qty;
    }
    return map;
  }, [cart]);

  // --- Cart & Rate Actions ---
  const flashAdded = (id: string) => {
    setRecentlyAddedId(id);
    window.setTimeout(() => {
      setRecentlyAddedId((curr) => (curr === id ? null : curr));
    }, 650);
  };

  const getLineUnitPrice = (item: Pick<CartLineItem, "customUnitPrice" | "wholesalePrice" | "retailPrice">) =>
    item.customUnitPrice !== null
      ? item.customUnitPrice
      : rateMode === "wholesale"
        ? item.wholesalePrice
        : item.retailPrice;

  const showRemovedToast = (removed: CartLineItem) => {
    const unitPrice = getLineUnitPrice(removed);
    toast.info("Removed from cart", {
      id: `pos-cart-${removed.id}`,
      description: `${removed.title} (${removed.sku}) • ${removed.qty} × ${fmtPrice(unitPrice)}`,
      duration: 4200,
      action: {
        label: "Undo",
        onClick: () => {
          setCart((prev) =>
            prev.some((row) => row.id === removed.id) ? prev : [...prev, removed]
          );
          toast.success("Restored to cart", {
            id: `pos-cart-${removed.id}`,
            description: `${removed.title} (${removed.sku}) • Qty: ${removed.qty}`,
            duration: 2200,
          });
        },
      },
    });
  };

  const addProductToCart = (product: AdminProduct): boolean => {
    if (product.stock <= 0) {
      toast.error("Out of stock", {
        id: `pos-cart-${product._id}`,
        description: `${product.title} (${product.sku}) has 0 units available.`,
        duration: 2800,
      });
      return false;
    }

    const wsPrice = getWholesalePrice(product);
    const existing = cart.find((item) => item.id === product._id);

    if (existing && existing.qty >= product.stock) {
      toast.warning("Stock limit reached", {
        id: `pos-cart-${product._id}`,
        description: `${product.title} (${product.sku}) — max ${product.stock} unit(s) available.`,
        duration: 2800,
      });
      return false;
    }

    if (existing) {
      const nextQty = existing.qty + 1;
      const unitPrice =
        existing.customUnitPrice !== null
          ? existing.customUnitPrice
          : rateMode === "wholesale"
            ? wsPrice
            : product.sellingPrice;

      setCart((prev) =>
        prev.map((item) =>
          item.id === product._id
            ? {
              ...item,
              qty: Math.min(product.stock, item.qty + 1),
              maxStock: product.stock,
              retailPrice: product.sellingPrice,
              wholesalePrice: wsPrice,
            }
            : item
        )
      );

      toast.success("Quantity updated", {
        id: `pos-cart-${product._id}`,
        description: `${product.title} (${product.sku}) • Qty: ${nextQty} × ${fmtPrice(unitPrice)} = ${fmtPrice(nextQty * unitPrice)}`,
        duration: 2000,
      });
    } else {
      const unitPrice =
        rateMode === "wholesale" ? wsPrice : product.sellingPrice;

      setCart((prev) => {
        if (prev.some((item) => item.id === product._id)) {
          return prev.map((item) =>
            item.id === product._id
              ? {
                ...item,
                qty: Math.min(product.stock, item.qty + 1),
                maxStock: product.stock,
                retailPrice: product.sellingPrice,
                wholesalePrice: wsPrice,
              }
              : item
          );
        }
        return [
          ...prev,
          {
            id: product._id,
            productId: product._id,
            sku: product.sku,
            title: product.title,
            brand: product.brand,
            qty: 1,
            maxStock: product.stock,
            retailPrice: product.sellingPrice,
            wholesalePrice: wsPrice,
            buyingPrice: product.buyingPrice,
            customUnitPrice: null,
            isCustom: false,
          },
        ];
      });

      toast.success("Added to cart", {
        id: `pos-cart-${product._id}`,
        description: `${product.title} (${product.sku}) • Qty: 1 × ${fmtPrice(unitPrice)}`,
        duration: 2200,
      });
    }

    flashAdded(product._id);
    return true;
  };

  const handleScanOrEnter = () => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      searchInputRef.current?.focus();
      return;
    }

    const activeProducts = products.filter((p) => p.status === "ACTIVE");
    const exactSku = activeProducts.find((p) => p.sku.toLowerCase() === q);
    const exactTitle = activeProducts.find((p) => p.title.toLowerCase() === q);
    const target =
      exactSku ?? exactTitle ?? (filteredProducts.length === 1 ? filteredProducts[0] : null);

    if (!target) {
      toast.info("Product not found", {
        id: "pos-scan-info",
        description: "No exact SKU or single match found — click a product row to add.",
        duration: 2600,
      });
      return;
    }

    if (addProductToCart(target)) {
      setSearchQuery("");
      searchInputRef.current?.focus();
    }
  };

  const updateCartQty = (id: string, nextQty: number) => {
    const target = cart.find((item) => item.id === id);
    if (!target) return;

    if (nextQty <= 0) {
      setCart((prev) => prev.filter((item) => item.id !== id));
      showRemovedToast(target);
      return;
    }

    const clamped =
      target.maxStock !== null ? Math.min(target.maxStock, nextQty) : nextQty;

    if (target.maxStock !== null && nextQty > target.maxStock) {
      toast.warning("Stock limit reached", {
        id: `pos-cart-${target.id}`,
        description: `${target.title} (${target.sku}) — max ${target.maxStock} unit(s) available.`,
        duration: 2800,
      });
      if (target.qty === clamped) return;
    }

    if (clamped === target.qty) return;

    const unitPrice = getLineUnitPrice(target);
    const isIncrement = clamped > target.qty;

    setCart((prev) =>
      prev.map((item) => (item.id === id ? { ...item, qty: clamped } : item))
    );

    const toastFn = isIncrement ? toast.success : toast.info;
    toastFn("Quantity updated", {
      id: `pos-cart-${target.id}`,
      description: `${target.title} (${target.sku}) • Qty: ${clamped} × ${fmtPrice(unitPrice)} = ${fmtPrice(clamped * unitPrice)}`,
      duration: 2000,
    });
  };

  const removeCartItem = (id: string) => {
    const removed = cart.find((item) => item.id === id);
    if (!removed) return;
    setCart((prev) => prev.filter((item) => item.id !== id));
    showRemovedToast(removed);
  };

  const commitPriceOverride = (id: string) => {
    const parsed = Number(priceDraft);
    if (Number.isFinite(parsed) && parsed >= 0) {
      setCart((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, customUnitPrice: Math.round(parsed * 100) / 100 }
            : item
        )
      );
    }
    setEditingPriceId(null);
    setPriceDraft("");
  };

  const resetPriceOverride = (id: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, customUnitPrice: null } : item
      )
    );
  };

  const handleRateModeChange = (nextMode: RateMode) => {
    setRateMode(nextMode);
    if (nextMode === "wholesale" && (channel === "pos" || channel === "retail")) {
      setChannel("wholesale");
    } else if (nextMode === "retail" && channel === "wholesale") {
      setChannel("pos");
    }
  };

  const applyMatchedContact = (match: (typeof phoneMatches)[number]) => {
    setCustomerPhone(match.phone);
    setCustomerName(match.name);
    if (match.address) setShippingAddress(match.address);
    if (match.kind === "dealer") {
      setRateMode("wholesale");
      setChannel("dealer");
    } else if (match.kind === "wholesale") {
      setRateMode("wholesale");
      setChannel("wholesale");
    } else if (match.kind === "apps" || match.kind === "website") {
      setRateMode("retail");
      setChannel(match.kind);
    } else {
      setRateMode("retail");
      setChannel("pos");
    }
    toast.success(`Loaded ${match.label}: ${match.name}`);
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    const title = customForm.title.trim();
    const qty = Math.max(1, Math.floor(Number(customForm.qty || 1)));
    const unitPrice = Number(customForm.unitPrice);
    const buyingPrice = Math.max(0, Number(customForm.buyingPrice || 0));

    if (!title) {
      toast.error("Please enter a custom item or service name");
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      toast.error("Unit price must be greater than 0");
      return;
    }

    const sku = customForm.sku.trim().toUpperCase() || "CUSTOM";
    const id = `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    setCart((prev) => [
      ...prev,
      {
        id,
        productId: null,
        sku,
        title: title.toUpperCase(),
        brand: "Custom",
        qty,
        maxStock: null,
        retailPrice: unitPrice,
        wholesalePrice: unitPrice,
        buyingPrice,
        customUnitPrice: null,
        isCustom: true,
      },
    ]);

    setCustomForm({
      title: "",
      sku: "",
      qty: "1",
      unitPrice: "",
      buyingPrice: "",
    });
    setCustomModalOpen(false);
    toast.success("Custom item added", {
      id: `pos-cart-${id}`,
      description: `${title.toUpperCase()} (${sku}) • Qty: ${qty} × ${fmtPrice(unitPrice)} = ${fmtPrice(qty * unitPrice)}`,
      duration: 2400,
    });
  };

  const handleClearAll = (showToast = false) => {
    const previousCart = cart;
    setCart([]);
    setCustomerPhone("");
    setCustomerName("");
    setShippingAddress("");
    setSelectedZoneId("auto");
    setDeliveryMode("counter");
    setUseZoneCharge(false);
    setDeliveryFeeOverride(null);
    setDiscountInput("");
    setPaymentMethodKey("cash_counter");
    setPaidAmountInput("");
    setPaidTouched(false);
    setTxnRef("");
    setOrderNotes("");
    setPhoneTouched(false);

    if (showToast && previousCart.length > 0) {
      const qtyCount = previousCart.reduce((sum, item) => sum + item.qty, 0);
      toast.info("Cart cleared", {
        id: "pos-cart-clear",
        description: `Removed ${previousCart.length} item(s) (${qtyCount} total unit(s)) from order.`,
        duration: 4500,
        action: {
          label: "Undo",
          onClick: () => {
            setCart(previousCart);
            toast.success("Cart restored", {
              id: "pos-cart-clear",
              description: `Restored ${previousCart.length} item(s) to the order.`,
              duration: 2200,
            });
          },
        },
      });
    }
  };

  const handleRefreshAll = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "categories"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "zones"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "customers"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "dealers"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "dealer-settings"] }),
    ]);
  };

  const activeBranchId =
    branchId === "all" ? branches[0]?._id || "branch-jashore" : branchId;
  const activeBranchName =
    branches.find((b) => b._id === activeBranchId)?.name || "Main Branch";

  // --- Order Submission Mutation ---
  const createOrderMutation = useMutation({
    mutationFn: async () => {
      const catalogItems = cart.filter((item) => !item.isCustom && item.productId);
      const customItems = cart.filter((item) => item.isCustom || !item.productId);
      const cleanName = customerName.trim() || "Walk-in Customer";
      const cleanPhone = customerPhone.trim();

      const createdOrders: AdminOrder[] = [];

      // Allocate discount & paid amount proportionally across catalog lines
      const catalogSubtotal = catalogItems.reduce(
        (sum, item) => sum + getEffectiveUnitPrice(item) * item.qty,
        0
      );

      let remainingDiscount = discountAmount;
      let remainingPaid = Math.min(grandTotal, effectivePaidAmount);

      for (let i = 0; i < catalogItems.length; i++) {
        const item = catalogItems[i];
        const lineSubtotal = getEffectiveUnitPrice(item) * item.qty;
        const isLast = i === catalogItems.length - 1;

        const lineDiscount =
          catalogSubtotal > 0
            ? isLast
              ? Math.max(0, Math.min(lineSubtotal, remainingDiscount))
              : Math.round((discountAmount * (lineSubtotal / catalogSubtotal)) * 100) / 100
            : 0;
        remainingDiscount = Math.max(0, remainingDiscount - lineDiscount);

        const lineNet = Math.max(0, lineSubtotal - lineDiscount);
        const linePaid =
          paymentMethod === "DUE" && !paidTouched
            ? 0
            : isLast
              ? Math.max(0, Math.min(lineNet, remainingPaid))
              : Math.min(lineNet, remainingPaid);
        remainingPaid = Math.max(0, remainingPaid - linePaid);

        const created = await adminApi.createOrder({
          branchId: activeBranchId,
          customerName: cleanName,
          customerPhone: cleanPhone,
          channel,
          paymentMethod,
          productId: item.productId as string,
          qty: item.qty,
          discount: lineDiscount,
          paidAmount: Math.round(linePaid * 100) / 100,
        });
        createdOrders.push(created);
      }

      const receiptData: CompletedReceipt = {
        orderNumbers:
          createdOrders.length > 0
            ? createdOrders.map((o) => o.orderNumber)
            : [`CUSTOM-${Date.now().toString().slice(-4)}`],
        createdAt: new Date().toISOString(),
        branchName: activeBranchName,
        customerName: cleanName,
        customerPhone: cleanPhone,
        shippingAddress: shippingAddress.trim(),
        zoneName: detectedZone?.name || "Default Zone",
        deliveryModeLabel: activeDeliveryConfig.label,
        rateMode,
        channel,
        paymentMethod,
        paymentMethodLabel: activePaymentOption.label,
        paymentStatus,
        txnRef: txnRef.trim(),
        items: cart.map((item) => {
          const unitPrice = getEffectiveUnitPrice(item);
          return {
            sku: item.sku,
            title: item.title,
            qty: item.qty,
            unitPrice,
            total: Math.round(unitPrice * item.qty * 100) / 100,
            isCustom: item.isCustom,
          };
        }),
        subtotal,
        discountAmount,
        deliveryCharge,
        grandTotal,
        paidAmount: Math.min(grandTotal, effectivePaidAmount),
        dueAmount,
        changeAmount,
        notes: orderNotes.trim(),
        hadCustomItems: customItems.length > 0,
      };

      return { createdOrders, receiptData, customCount: customItems.length };
    },
    onSuccess: ({ createdOrders, receiptData, customCount }) => {
      if (customCount > 0 && createdOrders.length > 0) {
        toast.success(
          `${createdOrders.length} catalog order(s) saved. ${customCount} custom item(s) included on receipt.`
        );
      } else if (customCount > 0 && createdOrders.length === 0) {
        toast.warning(
          "Receipt generated for custom item(s). Backend /orders requires catalog SKUs to persist stock orders."
        );
      } else {
        toast.success(
          `Order ${createdOrders.map((o) => o.orderNumber).join(", ")} completed & stock updated!`
        );
      }

      setReceipt(receiptData);
      handleClearAll();
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      onDataChanged();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to complete order");
    },
  });

  const handleSubmitOrder = () => {
    setPhoneTouched(true);

    if (cart.length === 0) {
      toast.error("Please add at least one product to the cart");
      return;
    }

    if (!customerPhone.trim()) {
      toast.error("Mobile Number is required for POS checkout");
      return;
    }

    if (!isValidBdPhone(customerPhone)) {
      toast.error("Enter a valid Bangladesh mobile number (e.g. 017XXXXXXXX)");
      return;
    }

    if (deliveryMode !== "counter" && !shippingAddress.trim()) {
      toast.error("Please enter a shipping address for delivery orders");
      return;
    }

    createOrderMutation.mutate();
  };

  const scrollCategoryRail = (delta: number) => {
    categoryRailRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  const isLoadingCatalog = productsQuery.isPending || productsQuery.isFetching;
  const hasAnythingToClear =
    cart.length > 0 ||
    customerPhone.trim().length > 0 ||
    customerName.trim().length > 0 ||
    shippingAddress.trim().length > 0 ||
    discountInput.trim().length > 0;

  return (
    <div className="space-y-4">
      {/* Top Header Bar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Dashboard"
            className="w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#EF4444] to-[#DC2626] text-white flex items-center justify-center shadow-md shadow-red-500/20 shrink-0">
            <Store className="w-5 h-5" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                Point of Sale (POS) &amp; Order Creator
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#DC2626] text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] animate-pulse" />
                Live System
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              Select products, enter customer information, and process in-store
              or online orders instantly.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => setCustomModalOpen(true)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-[#DC2626] text-xs font-bold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Custom Item</span>
          </button>
          <button
            type="button"
            disabled={!hasAnythingToClear}
            onClick={() => handleClearAll(true)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </section>

      {/* Main 2-Column POS Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.58fr)_minmax(360px,1fr)] gap-4 items-start">
        {/* LEFT COLUMN: Search, Categories & Available Products */}
        <div className="min-w-0 space-y-4">
          {/* Search + Barcode + Category Pills */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 space-y-3">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleScanOrEnter();
                  }
                }}
                placeholder="Search products by part number, name, brand, SKU or scan barcode (Press Enter to add)..."
                className="w-full h-11 pl-10 pr-32 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-400 focus:ring-2 focus:ring-red-500/10 transition"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-[108px] p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={handleScanOrEnter}
                className="absolute right-1.5 inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold transition cursor-pointer"
              >
                <Barcode className="w-3.5 h-3.5 text-slate-500" />
                <span>Scan / Enter</span>
              </button>
            </div>

            {/* Horizontal Scrollable Category Chip Bar + Navbar Categories Mega Menu */}
            <div className="relative flex items-center gap-1.5">
              <div className="shrink-0">
                <DesktopCategoriesMegaMenu
                  categories={(categoriesQuery.data ?? []).map(
                    (c): Category => ({
                      _id: c._id,
                      title: c.title,
                      slug: c.slug,
                      level: c.level,
                      parentId: c.parentId,
                      status: c.status,
                    })
                  )}
                  variant="filter"
                  selectedLabel={
                    selectedCategory === "ALL" ? null : selectedCategory
                  }
                  onSelectCategory={(sel) =>
                    setSelectedCategory(sel.title || "ALL")
                  }
                />
              </div>
              <button
                type="button"
                aria-label="Scroll categories left"
                onClick={() => scrollCategoryRail(-220)}
                className="w-7 h-7 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <div
                ref={categoryRailRef}
                className="flex-1 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin"
              >
                <button
                  type="button"
                  onClick={() => setSelectedCategory("ALL")}
                  className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${selectedCategory === "ALL"
                    ? "bg-[#DC2626] text-white shadow-sm shadow-red-500/20"
                    : "bg-slate-100 hover:bg-slate-200/80 text-slate-600"
                    }`}
                >
                  All Products
                </button>
                {categoryChips.map((cat) => {
                  const isActive = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${isActive
                        ? "bg-[#DC2626] text-white shadow-sm shadow-red-500/20"
                        : "bg-slate-100 hover:bg-slate-200/80 text-slate-600"
                        }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                aria-label="Scroll categories right"
                onClick={() => scrollCategoryRail(220)}
                className="w-7 h-7 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>

          {/* Available Products Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
            {/* Toolbar */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <Box className="w-4 h-4 text-[#DC2626]" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  Available Products
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                  {filteredProducts.length} items
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${viewMode === "list"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                      }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>List View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${viewMode === "grid"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                      }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Grid View</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleRefreshAll}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold transition cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isLoadingCatalog ? "animate-spin" : ""}`}
                  />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* Product List / Grid Content */}
            {productsQuery.isPending ? (
              <div className="p-8 space-y-3">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div
                    key={n}
                    className="h-12 rounded-xl bg-slate-100 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="p-10 text-center space-y-2.5">
                <Package className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-700">
                  No matching products found
                </p>
                <p className="text-xs text-slate-500">
                  Try clearing your search query or switching back to All
                  Products.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("ALL");
                  }}
                  className="rounded-xl cursor-pointer"
                >
                  Reset Filters
                </Button>
              </div>
            ) : viewMode === "list" ? (
              <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-sm border-b border-slate-200/70">
                    <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 pl-4 pr-2 whitespace-nowrap">
                        Part No
                      </th>
                      <th className="py-2.5 px-2">Item</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Brand</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Stock</th>
                      <th className="py-2.5 px-2 text-right whitespace-nowrap">
                        Retail Rate
                      </th>
                      <th className="py-2.5 px-2 text-right whitespace-nowrap">
                        Wholesale Rate
                      </th>
                      <th className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredProducts.map((p) => {
                      const wsPrice = getWholesalePrice(p);
                      const inCartQty = cartQtyMap[p._id] || 0;
                      const isLow = p.stock > 0 && p.stock <= p.lowStockThreshold;
                      const isOut = p.stock <= 0;
                      const isFlashing = recentlyAddedId === p._id;

                      return (
                        <tr
                          key={p._id}
                          onClick={() => {
                            if (!isOut) addProductToCart(p);
                          }}
                          className={`transition-colors ${isOut
                            ? "opacity-55 bg-slate-50/60"
                            : isFlashing
                              ? "bg-emerald-50/80"
                              : inCartQty > 0
                                ? "bg-red-50/35 hover:bg-red-50/60 cursor-pointer"
                                : "hover:bg-slate-50/80 cursor-pointer"
                            }`}
                        >
                          <td className="py-2.5 pl-4 pr-2 whitespace-nowrap">
                            <span className="inline-block px-2 py-0.5 rounded-md border border-blue-200 bg-blue-50/60 text-blue-700 font-mono text-[10px] font-bold">
                              {p.sku}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 min-w-[180px]">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200/70 flex items-center justify-center shrink-0 text-slate-400">
                                <Package className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 leading-snug line-clamp-2 uppercase text-[11px]">
                                  {p.title}
                                </p>
                                {p.category ? (
                                  <p className="text-[10px] text-slate-400 truncate">
                                    {p.category}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-2 font-semibold text-slate-600 whitespace-nowrap uppercase text-[11px]">
                            {p.brand}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${isOut
                                ? "bg-red-100 text-red-700"
                                : isLow
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                                }`}
                            >
                              {isOut ? "Out of stock" : `${p.stock} in stock`}
                            </span>
                          </td>
                          <td
                            className={`py-2.5 px-2 text-right font-extrabold whitespace-nowrap ${rateMode === "retail"
                              ? "text-[#DC2626]"
                              : "text-slate-500 font-semibold"
                              }`}
                          >
                            {fmtPrice(p.sellingPrice)}
                          </td>
                          <td
                            className={`py-2.5 px-2 text-right whitespace-nowrap ${rateMode === "wholesale"
                              ? "text-[#7C3AED] font-extrabold"
                              : "text-purple-500 font-semibold"
                              }`}
                          >
                            {fmtPrice(wsPrice)}
                          </td>
                          <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={isOut}
                              onClick={(e) => {
                                e.stopPropagation();
                                addProductToCart(p);
                              }}
                              aria-label={`Add ${p.title}`}
                              className={`inline-flex items-center justify-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-bold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${inCartQty > 0
                                ? "bg-[#DC2626] text-white shadow-xs"
                                : "bg-red-50 hover:bg-[#DC2626] text-[#DC2626] hover:text-white border border-red-200"
                                }`}
                            >
                              <Plus className="w-3 h-3" />
                              <span>{inCartQty > 0 ? inCartQty : "Add"}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-3 max-h-[640px] overflow-y-auto">
                {filteredProducts.map((p) => {
                  const wsPrice = getWholesalePrice(p);
                  const inCartQty = cartQtyMap[p._id] || 0;
                  const isLow = p.stock > 0 && p.stock <= p.lowStockThreshold;
                  const isOut = p.stock <= 0;

                  return (
                    <div
                      key={p._id}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition ${inCartQty > 0
                        ? "border-red-300 bg-red-50/25 shadow-xs"
                        : "border-slate-200/80 bg-white hover:border-red-200 hover:shadow-sm"
                        }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded-md border border-blue-200 bg-blue-50/60 text-blue-700 font-mono text-[10px] font-bold truncate">
                            {p.sku}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${isOut
                              ? "bg-red-100 text-red-700"
                              : isLow
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-emerald-50 text-emerald-700"
                              }`}
                          >
                            {isOut ? "Out" : `${p.stock} left`}
                          </span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200/70 flex items-center justify-center shrink-0 text-slate-400">
                            <Package className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 line-clamp-2 uppercase leading-snug">
                              {p.title}
                            </p>
                            <p className="text-[10px] text-slate-500 font-semibold mt-0.5 uppercase">
                              {p.brand} • {p.unit}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                          <div>
                            <p className="text-[9px] uppercase font-bold text-slate-400">
                              Retail
                            </p>
                            <p
                              className={`font-extrabold ${rateMode === "retail"
                                ? "text-[#DC2626]"
                                : "text-slate-600"
                                }`}
                            >
                              {fmtPrice(p.sellingPrice)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[9px] uppercase font-bold text-slate-400">
                              Wholesale
                            </p>
                            <p
                              className={`font-extrabold ${rateMode === "wholesale"
                                ? "text-[#7C3AED]"
                                : "text-purple-500"
                                }`}
                            >
                              {fmtPrice(wsPrice)}
                            </p>
                          </div>
                        </div>

                        {inCartQty > 0 ? (
                          <div className="flex items-center justify-between rounded-lg border border-red-200 bg-white overflow-hidden">
                            <button
                              type="button"
                              onClick={() => updateCartQty(p._id, inCartQty - 1)}
                              className="h-8 w-9 flex items-center justify-center text-[#DC2626] hover:bg-red-50 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-extrabold text-slate-900">
                              {inCartQty} in cart
                            </span>
                            <button
                              type="button"
                              onClick={() => addProductToCart(p)}
                              className="h-8 w-9 flex items-center justify-center text-[#DC2626] hover:bg-red-50 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isOut}
                            onClick={() => addProductToCart(p)}
                            className="w-full h-8 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{isOut ? "Out of Stock" : "Add to Cart"}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: Customer Info + Current Sale Cart */}
        <div className="min-w-0 space-y-4 xl:sticky xl:top-20">
          {/* Customer Information Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <User className="w-4 h-4 text-[#DC2626]" />
                <span>Customer Information</span>
              </h3>
              <span className="text-[11px] font-semibold text-[#DC2626]">
                * Required for POS
              </span>
            </div>

            {/* Rate Mode Switcher */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                  <Link2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Rate / বিক্রয় মূল্য ধরন</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${rateMode === "retail"
                    ? "bg-red-50 text-[#DC2626] border-red-200"
                    : "bg-purple-50 text-[#7C3AED] border-purple-200"
                    }`}
                >
                  {rateMode === "retail"
                    ? "Retail (খুচরা)"
                    : "Wholesale (পাইকারি)"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => handleRateModeChange("retail")}
                  className={`h-9 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${rateMode === "retail"
                    ? "bg-[#DC2626] text-white shadow-sm shadow-red-500/20"
                    : "text-slate-600 hover:bg-slate-50"
                    }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>Retail (খুচরা)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRateModeChange("wholesale")}
                  className={`h-9 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${rateMode === "wholesale"
                    ? "bg-[#7C3AED] text-white shadow-sm shadow-purple-500/20"
                    : "text-slate-600 hover:bg-slate-50"
                    }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Wholesale (পাইকারি)</span>
                </button>
              </div>
            </div>

            {/* Mobile Number + Smart Customer Lookup */}
            <div className="space-y-1.5 relative">
              <label className="text-[11px] font-bold text-slate-700 block">
                Mobile Number <span className="text-[#DC2626]">*</span>
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  onBlur={() => setPhoneTouched(true)}
                  placeholder="e.g. 017XXXXXXXX"
                  className={`w-full h-10 pl-9 pr-3 rounded-xl border text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 transition ${phoneTouched &&
                    customerPhone.trim() &&
                    !isValidBdPhone(customerPhone)
                    ? "border-amber-400 focus:border-amber-500 focus:ring-amber-500/10"
                    : "border-slate-200 focus:border-red-400 focus:ring-red-500/10"
                    }`}
                />
              </div>

              {phoneTouched &&
                customerPhone.trim() &&
                !isValidBdPhone(customerPhone) ? (
                <p className="text-[10px] text-amber-600 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  Expected 11-digit BD number (013–019XXXXXXXX)
                </p>
              ) : null}

              {exactMatchedContact ? (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-emerald-800 font-semibold truncate">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">
                      {exactMatchedContact.label}: {exactMatchedContact.name}
                    </span>
                  </span>
                  {exactMatchedContact.due > 0 ? (
                    <span className="text-amber-700 font-bold shrink-0">
                      Due {fmtPrice(exactMatchedContact.due)}
                    </span>
                  ) : null}
                </div>
              ) : phoneMatches.length > 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white shadow-sm divide-y divide-slate-100 overflow-hidden">
                  {phoneMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => applyMatchedContact(m)}
                      className="w-full px-3 py-2 text-left hover:bg-red-50/60 flex items-center justify-between gap-2 text-xs cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {m.name}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {m.phone} • {m.label}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold text-[#DC2626] shrink-0">
                        Auto-fill
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Customer Name */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-700 block">
                Customer Name
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in Customer / Name"
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-red-400 focus:ring-2 focus:ring-red-500/10 transition"
                />
              </div>
            </div>

            {/* Shipping Address */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-700 block">
                Shipping / Delivery Address
              </label>
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <textarea
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Full address (or leave empty for shop counter sale)"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-red-400 focus:ring-2 focus:ring-red-500/10 transition resize-y min-h-[66px]"
                />
              </div>
            </div>

            {/* Regional Zone Dropdown (Bangladesh Divisions + Custom Zones from backend) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold text-slate-700">
                  Regional Zone / Division (বাংলাদেশ বিভাগ / জোন)
                </label>
                {detectedZone && deliveryMode !== "counter" ? (
                  <button
                    type="button"
                    onClick={() => setUseZoneCharge((v) => !v)}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition cursor-pointer ${useZoneCharge
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:border-red-200 hover:text-[#DC2626]"
                      }`}
                  >
                    {useZoneCharge
                      ? `Using zone rate ${fmtPrice(detectedZone.deliveryCharge)}`
                      : `Use zone rate ${fmtPrice(detectedZone.deliveryCharge)}`}
                  </button>
                ) : null}
              </div>
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={selectedZoneId}
                  disabled={zonesQuery.isPending}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedZoneId(next);
                    setDeliveryFeeOverride(null);
                    if (next === "auto") setUseZoneCharge(false);
                  }}
                  className="w-full h-10 pl-9 pr-8 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-red-400 focus:ring-2 focus:ring-red-500/10 disabled:opacity-60 cursor-pointer"
                >
                  <option value="auto">
                    {zonesQuery.isPending
                      ? "Loading Bangladesh divisions..."
                      : zoneResolution.matchedBy === "AUTO" && detectedZone
                        ? `Auto-detect: ${detectedZone.name}${detectedZone.bnName ? ` (${detectedZone.bnName})` : ""}`
                        : defaultDivisionZone
                          ? `Auto-detect / Default (${defaultDivisionZone.name}${defaultDivisionZone.bnName ? ` — ${defaultDivisionZone.bnName}` : ""})`
                          : "-- Auto-detect / Default Zone --"}
                  </option>
                  {divisionZones.length > 0 ? (
                    <optgroup label="Bangladesh Divisions (বাংলাদেশ বিভাগসমূহ)">
                      {divisionZones.map((z) => (
                        <option key={z._id} value={z._id}>
                          {z.name}
                          {z.bnName ? ` — ${z.bnName}` : ""} ({fmtPrice(z.deliveryCharge)})
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                  {customZones.length > 0 ? (
                    <optgroup label="Custom Zones (কাস্টম জোন)">
                      {customZones.map((z) => (
                        <option key={z._id} value={z._id}>
                          {z.name}
                          {z.bnName ? ` — ${z.bnName}` : ""} ({fmtPrice(z.deliveryCharge)})
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </select>
              </div>
              {zonesQuery.isError ? (
                <p className="text-[10px] text-rose-600 font-medium flex items-center gap-1.5">
                  <span>Failed to load zones from backend.</span>
                  <button
                    type="button"
                    onClick={() => void zonesQuery.refetch()}
                    className="underline font-bold cursor-pointer"
                  >
                    Retry
                  </button>
                </p>
              ) : selectedZoneId === "auto" && detectedZone ? (
                <p
                  className={`text-[10px] font-medium ${zoneResolution.matchedBy === "AUTO"
                      ? "text-emerald-700"
                      : "text-slate-500"
                    }`}
                >
                  {zoneResolution.matchedBy === "AUTO" ? (
                    <>
                      Auto-detected: <span className="font-bold">{detectedZone.name}</span>
                      {detectedZone.bnName ? ` (${detectedZone.bnName})` : ""} •{" "}
                      {fmtPrice(detectedZone.deliveryCharge)}
                    </>
                  ) : (
                    <>
                      Default division:{" "}
                      <span className="font-semibold text-slate-700">
                        {detectedZone.name}
                      </span>
                      {detectedZone.bnName ? ` (${detectedZone.bnName})` : ""} — enter
                      district in address to auto-detect
                    </>
                  )}
                </p>
              ) : null}
            </div>

            {/* Delivery Zone & Mode */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-700 block">
                Delivery Zone &amp; Mode
              </label>
              <div className="grid grid-cols-3 gap-2">
                {DELIVERY_MODES.map((mode) => {
                  const Icon = mode.icon;
                  const isActive = deliveryMode === mode.key;
                  return (
                    <button
                      key={mode.key}
                      type="button"
                      onClick={() => {
                        setDeliveryMode(mode.key);
                        setDeliveryFeeOverride(null);
                        if (mode.key === "counter") setUseZoneCharge(false);
                      }}
                      className={`py-2.5 px-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-center transition cursor-pointer ${isActive
                        ? "bg-[#DC2626] border-[#DC2626] text-white shadow-sm shadow-red-500/20"
                        : "bg-white border-slate-200 text-slate-700 hover:border-red-200 hover:bg-red-50/40"
                        }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-[10px] font-bold leading-tight">
                        {mode.label} ({fmtPrice(mode.charge)})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Current Sale Cart & Payment Calculator Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
            {/* Cart Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-[#DC2626]" />
                <span>Current Sale Cart</span>
              </h3>
              <div className="flex items-center gap-1.5">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${rateMode === "retail"
                    ? "bg-red-50 text-[#DC2626] border-red-200"
                    : "bg-purple-50 text-[#7C3AED] border-purple-200"
                    }`}
                >
                  {rateMode === "retail"
                    ? "Retail (খুচরা)"
                    : "Wholesale (পাইকারি)"}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                  {totalCartQty} {totalCartQty === 1 ? "Item" : "Items"}
                </span>
              </div>
            </div>

            <div className="p-4 space-y-3.5">
              {/* Cart Line Items Table */}
              {cart.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 px-5 py-7 text-center space-y-1.5">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-300 flex items-center justify-center mx-auto">
                    <ShoppingCart className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-bold text-slate-600">
                    Your cart is empty
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Click a product, scan a barcode, or add a custom item.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200/90 overflow-x-auto max-h-[260px] overflow-y-auto">
                  <table className="w-full text-left border-collapse min-w-[430px]">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200/80 z-10">
                      <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-2 pl-2.5 pr-1.5">Part No</th>
                        <th className="py-2 px-1.5">Item</th>
                        <th className="py-2 px-1.5">Rate</th>
                        <th className="py-2 px-1.5 text-center">Qty</th>
                        <th className="py-2 px-1.5 text-right">Total</th>
                        <th className="py-2 pl-1 pr-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {cart.map((item) => {
                        const unitPrice = getEffectiveUnitPrice(item);
                        const lineTotal = unitPrice * item.qty;
                        const isEditing = editingPriceId === item.id;
                        const rateBadge = item.isCustom
                          ? { label: "Cst", cls: "bg-amber-50 text-amber-700 border-amber-200" }
                          : rateMode === "wholesale"
                            ? { label: "Whl", cls: "bg-purple-50 text-[#7C3AED] border-purple-200" }
                            : { label: "Ret", cls: "bg-red-50 text-[#DC2626] border-red-200" };

                        return (
                          <tr key={item.id} className="hover:bg-slate-50/70">
                            <td className="py-2 pl-2.5 pr-1.5 whitespace-nowrap">
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded border font-mono text-[9px] font-bold ${item.isCustom
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : "bg-blue-50/70 text-blue-700 border-blue-200"
                                  }`}
                              >
                                {item.isCustom ? "CUSTOM" : item.sku}
                              </span>
                            </td>
                            <td className="py-2 px-1.5 max-w-[115px]">
                              <p
                                title={item.title}
                                className="text-[11px] font-extrabold text-slate-900 truncate uppercase"
                              >
                                {item.title}
                              </p>
                            </td>
                            <td className="py-2 px-1.5 whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <span
                                  className={`px-1 py-0.5 rounded border text-[9px] font-bold ${rateBadge.cls}`}
                                >
                                  {rateBadge.label}
                                </span>
                                {isEditing ? (
                                  <input
                                    autoFocus
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={priceDraft}
                                    onChange={(e) => setPriceDraft(e.target.value)}
                                    onBlur={() => commitPriceOverride(item.id)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") commitPriceOverride(item.id);
                                      if (e.key === "Escape") setEditingPriceId(null);
                                    }}
                                    className="w-[62px] h-6 px-1.5 rounded border border-red-300 bg-white text-[11px] font-bold text-slate-900 text-right focus:outline-none"
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    title="Click to edit unit rate"
                                    onClick={() => {
                                      setEditingPriceId(item.id);
                                      setPriceDraft(String(unitPrice));
                                    }}
                                    className="h-6 min-w-[56px] px-1.5 rounded border border-slate-200 bg-white hover:border-red-300 text-[11px] font-bold text-slate-800 text-right tabular-nums cursor-pointer"
                                  >
                                    {Number(unitPrice.toFixed(2))}
                                  </button>
                                )}
                                {item.customUnitPrice !== null ? (
                                  <button
                                    type="button"
                                    title="Reset to default rate"
                                    onClick={() => resetPriceOverride(item.id)}
                                    className="text-purple-600 hover:text-purple-800 cursor-pointer"
                                  >
                                    <RotateCcw className="w-2.5 h-2.5" />
                                  </button>
                                ) : null}
                              </div>
                            </td>
                            <td className="py-2 px-1.5 whitespace-nowrap text-center">
                              <div className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-0.5 h-6">
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(item.id, item.qty - 1)}
                                  className="w-5 h-5 flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
                                >
                                  <Minus className="w-2.5 h-2.5" />
                                </button>
                                <span className="min-w-[20px] text-center text-[11px] font-extrabold text-slate-900 tabular-nums">
                                  {item.qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(item.id, item.qty + 1)}
                                  className="w-5 h-5 flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
                                >
                                  <Plus className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </td>
                            <td className="py-2 px-1.5 text-right font-extrabold text-slate-900 whitespace-nowrap tabular-nums text-[11px]">
                              {fmtPrice(lineTotal)}
                            </td>
                            <td className="py-2 pl-1 pr-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-0.5">
                                <button
                                  type="button"
                                  aria-label={`Inspect ${item.title}`}
                                  onClick={() => setInspectItem(item)}
                                  className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Remove ${item.title}`}
                                  onClick={() => removeCartItem(item.id)}
                                  className="p-1 rounded text-slate-400 hover:text-[#DC2626] hover:bg-red-50 transition cursor-pointer"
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
              )}

              {/* Totals Breakdown */}
              <div className="space-y-2 pt-1 border-t border-slate-100 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span className="font-medium">Cart Subtotal:</span>
                  <span className="font-extrabold text-slate-900 tabular-nums">
                    {fmtPrice(subtotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-slate-600">
                  <span className="font-medium">Delivery / Shipping Fee:</span>
                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-400 font-bold">
                      ৳
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={
                        deliveryFeeOverride !== null
                          ? deliveryFeeOverride
                          : String(defaultDeliveryCharge)
                      }
                      onChange={(e) => setDeliveryFeeOverride(e.target.value)}
                      className="w-24 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-right text-xs font-extrabold text-slate-900 tabular-nums focus:outline-none focus:border-red-400"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                    <Tag className="w-3.5 h-3.5" />
                    <span>Special Discount (৳):</span>
                  </span>
                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[11px] text-emerald-600 font-bold">
                      -৳
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      placeholder="0"
                      className="w-24 h-8 px-2.5 rounded-lg border border-emerald-300 bg-emerald-50/70 text-right text-xs font-extrabold text-emerald-800 placeholder:text-emerald-400 tabular-nums focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Current Sale Total Bar */}
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="text-xs font-extrabold text-slate-800">
                    Current Sale Total:
                  </span>
                  <span className="text-sm font-black text-slate-900 tabular-nums">
                    {fmtPrice(grandTotal)}
                  </span>
                </div>

                {/* TOTAL PAYABLE AMOUNT Red Banner */}
                <div className="rounded-xl bg-gradient-to-r from-[#DC2626] to-[#B91C1C] px-4 py-3 text-white flex items-center justify-between gap-3 shadow-sm shadow-red-500/20">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-red-100">
                      Total Payable Amount
                    </p>
                    <p className="text-2xl font-black tracking-tight leading-tight tabular-nums">
                      {fmtPrice(grandTotal)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] font-semibold text-red-100 mb-1">
                      Payment Status
                    </p>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-md text-[10px] font-black tracking-wide uppercase ${paymentStatus === "PAID"
                        ? "bg-emerald-500 text-white"
                        : paymentStatus === "PARTIAL"
                          ? "bg-amber-400 text-slate-900"
                          : "bg-white text-[#DC2626]"
                        }`}
                    >
                      {paymentStatus}
                    </span>
                  </div>
                </div>
              </div>

              {/* Payment Tender & Cash Calculator */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Calculator className="w-4 h-4 text-[#DC2626]" />
                    <span>Payment Tender &amp; Cash Calculator</span>
                  </h4>
                  <span className="text-[10px] font-semibold text-slate-400">
                    (টাকা গ্রহণ ও হিসাব)
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    Customer Paid / Cash Given (টাকা দেওয়া হয়েছে):
                  </label>
                  <div className="relative flex items-center">
                    <span className="text-sm font-bold text-slate-400 absolute left-3 pointer-events-none">
                      ৳
                    </span>
                    <input
                      ref={paidInputRef}
                      type="number"
                      min={0}
                      step="0.01"
                      value={
                        paidTouched
                          ? paidAmountInput
                          : String(effectivePaidAmount)
                      }
                      onChange={(e) => {
                        setPaidTouched(true);
                        setPaidAmountInput(e.target.value);
                      }}
                      placeholder="0"
                      className="w-full h-11 pl-7 pr-16 rounded-xl border border-slate-200 bg-white text-base font-black text-slate-900 tabular-nums focus:outline-none focus:border-red-400 focus:ring-2 focus:ring-red-500/10"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPaidTouched(true);
                        setPaidAmountInput("0");
                      }}
                      className="absolute right-2 h-7 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-bold text-slate-600 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {/* Quick Cash Denomination Chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPaidTouched(true);
                      setPaidAmountInput(String(grandTotal));
                    }}
                    className="h-7 px-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#DC2626] hover:text-[#DC2626] text-[10px] font-extrabold text-slate-800 transition cursor-pointer"
                  >
                    Exact ({fmtPrice(grandTotal)})
                  </button>
                  {QUICK_CASH_NOTES.map((note) => (
                    <button
                      key={note}
                      type="button"
                      onClick={() => {
                        setPaidTouched(true);
                        setPaidAmountInput(String(note));
                      }}
                      className="h-7 px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[10px] font-bold text-slate-700 tabular-nums transition cursor-pointer"
                    >
                      ৳{note}
                    </button>
                  ))}
                  {QUICK_CASH_ADDS.map((add) => (
                    <button
                      key={add}
                      type="button"
                      onClick={() => {
                        setPaidTouched(true);
                        const next =
                          Math.round((effectivePaidAmount + add) * 100) / 100;
                        setPaidAmountInput(String(next));
                      }}
                      className="h-7 px-2 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-[10px] font-extrabold text-[#DC2626] tabular-nums transition cursor-pointer"
                    >
                      +{add}
                    </button>
                  ))}
                </div>

                {/* 2-Column Exchange / Remaining Dues Cards */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div
                    className={`rounded-xl border p-3 transition ${changeAmount > 0
                      ? "border-emerald-400 bg-emerald-50/60 shadow-xs"
                      : "border-slate-200 bg-white"
                      }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                        <ArrowDownLeft className="w-3 h-3" />
                        Exchange / Return:
                      </span>
                      {changeAmount > 0 ? (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold">
                          ফেরত
                        </span>
                      ) : null}
                    </div>
                    <p
                      className={`text-lg font-black tabular-nums mt-1 ${changeAmount > 0 ? "text-emerald-700" : "text-slate-400"
                        }`}
                    >
                      {fmtPrice(changeAmount)}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                      {changeAmount > 0
                        ? "Due: ৳0 (কাস্টমারকে ফেরত দিন)"
                        : "No change to return"}
                    </p>
                  </div>

                  <div
                    className={`rounded-xl border p-3 transition ${dueAmount > 0
                      ? "border-amber-300 bg-amber-50/60"
                      : "border-slate-200 bg-white"
                      }`}
                  >
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold ${dueAmount > 0 ? "text-amber-700" : "text-slate-500"
                        }`}
                    >
                      <ArrowUpRight className="w-3 h-3" />
                      Remaining Dues:
                    </span>
                    <p
                      className={`text-lg font-black tabular-nums mt-1 ${dueAmount > 0 ? "text-amber-700" : "text-emerald-700"
                        }`}
                    >
                      {fmtPrice(dueAmount)}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                      {dueAmount > 0
                        ? "Customer balance remaining"
                        : "✓ Full Paid (Due: ৳0)"}
                    </p>
                  </div>
                </div>

                {/* Summary Status Strip */}
                <div
                  className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold ${dueAmount === 0
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : effectivePaidAmount > 0
                      ? "bg-amber-50 border-amber-200 text-amber-800"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                    }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {dueAmount === 0 ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                    {dueAmount === 0
                      ? "Order Full Paid (Due: ৳0)"
                      : effectivePaidAmount > 0
                        ? `Partial Paid (${fmtPrice(effectivePaidAmount)})`
                        : "Unpaid / Credit Sale"}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white border border-current/20 text-[10px] font-extrabold tabular-nums">
                    {changeAmount > 0
                      ? `Return / Exchange: ${fmtPrice(changeAmount)}`
                      : `Due: ${fmtPrice(dueAmount)}`}
                  </span>
                </div>
              </div>

              {/* Payment Method 2x3 Grid */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-700 block">
                  Payment Method
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_METHOD_OPTIONS.map((pm) => {
                    const active = paymentMethodKey === pm.key;
                    return (
                      <button
                        key={pm.key}
                        type="button"
                        onClick={() => {
                          setPaymentMethodKey(pm.key);
                          if (pm.key === "cod") {
                            setPaidTouched(true);
                            setPaidAmountInput("0");
                          } else {
                            setPaidTouched(false);
                            setPaidAmountInput("");
                          }
                        }}
                        className={`h-9 px-2 rounded-xl border text-[11px] font-bold transition cursor-pointer ${active
                          ? "bg-[#0F172A] border-[#0F172A] text-white shadow-xs"
                          : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                          }`}
                      >
                        {pm.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Payment Status & Txn ID / Ref */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    Payment Status
                  </label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => {
                      const next = e.target.value as PaymentStatusKey;
                      setPaidTouched(true);
                      if (next === "PAID") {
                        setPaidAmountInput(String(grandTotal));
                      } else if (next === "UNPAID") {
                        setPaidAmountInput("0");
                      } else {
                        if (effectivePaidAmount <= 0 || effectivePaidAmount >= grandTotal) {
                          setPaidAmountInput("");
                        }
                        window.setTimeout(() => paidInputRef.current?.focus(), 0);
                      }
                    }}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-[11px] font-bold text-slate-800 focus:outline-none focus:border-red-400 cursor-pointer"
                  >
                    <option value="PAID">
                      PAID (Full Paid / সম্পূর্ণ পরিশোধ)
                    </option>
                    <option value="PARTIAL">
                      PARTIAL (Partial Paid / আংশিক)
                    </option>
                    <option value="UNPAID">
                      UNPAID (Due / বাকি সেল)
                    </option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    Txn ID / Ref (Optional)
                  </label>
                  <input
                    type="text"
                    value={txnRef}
                    onChange={(e) => setTxnRef(e.target.value)}
                    placeholder="e.g. 9J8K7L6M"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 font-mono focus:outline-none focus:border-red-400"
                  />
                </div>
              </div>

              {/* Internal Note / Remark */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700 block">
                  Internal Note / Remark
                </label>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="e.g. Counter direct sale, fast delivery requested"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-red-400"
                />
              </div>

              {/* Primary Submit Button */}
              <Button
                type="button"
                disabled={cart.length === 0 || createOrderMutation.isPending}
                onClick={handleSubmitOrder}
                className="w-full h-12 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold text-sm shadow-md shadow-red-500/20 cursor-pointer disabled:opacity-50"
              >
                {createOrderMutation.isPending ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Creating Order...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Confirm &amp; Create Order ({fmtPrice(grandTotal)})
                  </>
                )}
              </Button>
            </div>
          </section>
        </div>
      </div>

      {/* Custom Item Dialog */}
      <Dialog open={customModalOpen} onOpenChange={setCustomModalOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-extrabold">
              <Plus className="w-4 h-4 text-[#DC2626]" />
              Add Custom Item / Service
            </DialogTitle>

          </DialogHeader>

          <form onSubmit={handleAddCustomItem} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">
                Item / Service Name <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                required
                placeholder="e.g. Fitting Charge / Custom Bracket"
                value={customForm.title}
                onChange={(e) =>
                  setCustomForm((f) => ({ ...f, title: e.target.value }))
                }
                className="h-10 rounded-xl"
              />
            </div>

            {/* <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">
                  Part No / SKU (Optional)
                </label>
                <Input
                  placeholder="CUSTOM"
                  value={customForm.sku}
                  onChange={(e) =>
                    setCustomForm((f) => ({ ...f, sku: e.target.value }))
                  }
                  className="h-10 rounded-xl font-mono uppercase"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">
                  Quantity <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  required
                  type="number"
                  min={1}
                  value={customForm.qty}
                  onChange={(e) =>
                    setCustomForm((f) => ({ ...f, qty: e.target.value }))
                  }
                  className="h-10 rounded-xl"
                />
              </div>
            </div> */}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">
                  Price (৳) <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  required
                  type="number"
                  min={0.01}
                  step="0.01"
                  placeholder="0.00"
                  value={customForm.unitPrice}
                  onChange={(e) =>
                    setCustomForm((f) => ({ ...f, unitPrice: e.target.value }))
                  }
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">
                  Quantity <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  required
                  type="number"
                  min={1}
                  value={customForm.qty}
                  onChange={(e) =>
                    setCustomForm((f) => ({
                      ...f,
                      qty: e.target.value,
                    }))
                  }
                  className="h-10 rounded-xl"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCustomModalOpen(false)}
                className="rounded-xl cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
              >
                Add to POS
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Product Details / Pricing Override Slide-Over Sheet */}
      <PosItemDetailsSheet
        item={inspectItem}
        rateMode={rateMode}
        category={
          inspectItem?.productId
            ? products.find((p) => p._id === inspectItem.productId)?.category
            : undefined
        }
        onClose={() => setInspectItem(null)}
        onApplyPrice={(itemId, newUnitPrice) => {
          setCart((prev) =>
            prev.map((row) =>
              row.id === itemId
                ? { ...row, customUnitPrice: newUnitPrice }
                : row
            )
          );
        }}
        onResetPrice={(itemId) => resetPriceOverride(itemId)}
      />

      {/* Receipt Preview Dialog */}
      <Dialog
        open={receipt !== null}
        onOpenChange={(open) => {
          if (!open) setReceipt(null);
        }}
      >
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-emerald-700">
              <CheckCircle2 className="w-5 h-5" />
              Order Completed Successfully
            </DialogTitle>
            <DialogDescription className="text-xs">
              Invoice preview ready to print or hand over to customer.
            </DialogDescription>
          </DialogHeader>

          {receipt ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-dashed border-slate-300">
                <div>
                  <p className="text-sm font-black text-slate-900">AutoLab</p>
                  <p className="text-[11px] text-slate-500">
                    {receipt.branchName}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {new Date(receipt.createdAt).toLocaleString("en-BD")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold text-[#DC2626]">
                    {receipt.orderNumbers.join(", ")}
                  </p>
                  <p className="text-[10px] uppercase font-bold text-slate-500">
                    {receipt.rateMode} • {receipt.paymentMethodLabel} •{" "}
                    {receipt.paymentStatus}
                  </p>
                  {receipt.txnRef ? (
                    <p className="text-[10px] font-mono text-slate-400">
                      Ref: {receipt.txnRef}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <p className="font-bold text-slate-900">
                    {receipt.customerName}
                  </p>
                  <p className="text-slate-500">{receipt.customerPhone}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-700">
                    {receipt.deliveryModeLabel}
                  </p>
                  <p className="text-slate-500">{receipt.zoneName}</p>
                </div>
              </div>

              {receipt.shippingAddress ? (
                <p className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5">
                  {receipt.shippingAddress}
                </p>
              ) : null}

              <table className="w-full text-[11px] border-t border-b border-slate-200">
                <thead>
                  <tr className="text-left text-slate-400 uppercase text-[9px]">
                    <th className="py-1.5">Item</th>
                    <th className="py-1.5 text-center">Qty</th>
                    <th className="py-1.5 text-right">Rate</th>
                    <th className="py-1.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receipt.items.map((item, idx) => (
                    <tr key={`${item.sku}-${idx}`}>
                      <td className="py-1.5 pr-2 font-medium text-slate-800">
                        {item.title}
                        <span className="block text-[9px] text-slate-400 font-mono">
                          {item.sku}
                        </span>
                      </td>
                      <td className="py-1.5 text-center font-bold">
                        {item.qty}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">
                        {fmtPrice(item.unitPrice)}
                      </td>
                      <td className="py-1.5 text-right font-bold tabular-nums">
                        {fmtPrice(item.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-semibold tabular-nums">
                    {fmtPrice(receipt.subtotal)}
                  </span>
                </div>
                {receipt.discountAmount > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Discount</span>
                    <span className="font-semibold text-emerald-700 tabular-nums">
                      -{fmtPrice(receipt.discountAmount)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span className="text-slate-500">Delivery Charge</span>
                  <span className="font-semibold tabular-nums">
                    {fmtPrice(receipt.deliveryCharge)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-black text-slate-900 pt-1 border-t border-slate-200">
                  <span>Grand Total</span>
                  <span className="text-[#DC2626] tabular-nums">
                    {fmtPrice(receipt.grandTotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Paid</span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {fmtPrice(receipt.paidAmount)}
                  </span>
                </div>
                {receipt.dueAmount > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-amber-700 font-bold">Due</span>
                    <span className="font-bold text-amber-700 tabular-nums">
                      {fmtPrice(receipt.dueAmount)}
                    </span>
                  </div>
                ) : null}
                {receipt.changeAmount > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-emerald-700 font-bold">Change</span>
                    <span className="font-bold text-emerald-700 tabular-nums">
                      {fmtPrice(receipt.changeAmount)}
                    </span>
                  </div>
                ) : null}
              </div>

              {receipt.notes ? (
                <p className="text-[10px] italic text-slate-500 pt-1">
                  Note: {receipt.notes}
                </p>
              ) : null}
            </div>
          ) : null}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => window.print()}
              className="rounded-xl cursor-pointer"
            >
              <Printer className="w-4 h-4 mr-1.5" />
              Print Invoice
            </Button>
            <Button
              type="button"
              onClick={() => setReceipt(null)}
              className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
            >
              New Sale
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

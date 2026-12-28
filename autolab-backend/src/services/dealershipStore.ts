import { randomUUID } from "node:crypto";

export type DealerTier =
  | "PLATINUM"
  | "GOLD"
  | "SILVER"
  | "BRONZE"
  | "STANDARD"
  | (string & {});
export type TierColor =
  | "purple"
  | "amber"
  | "slate"
  | "blue"
  | "emerald"
  | "rose";
export type SettlementStatus = "PENDING" | "APPROVED" | "REJECTED";
export type DealerOrderStatus = "PENDING" | "CONFIRMED" | "DELIVERED" | "CANCELLED";
export type SoCollectionStatus =
  | "DIRECT"
  | "NOT_COLLECTED"
  | "COLLECTED"
  | "SETTLED";

export interface DealerOrderItem {
  productId: string;
  title: string;
  sku: string;
  qty: number;
  unitPrice: number;
  total: number;
}

export interface DealerOrder {
  _id: string;
  orderNumber: string;
  dealerId: string;
  dealerName: string;
  dealerShopName: string;
  dealerZone: string;
  dealerPhone: string;
  salesOfficerId: string | null;
  salesOfficerName: string;
  salesOfficerPhone: string;
  customerName: string;
  customerPhone: string;
  soCollectedCash: boolean;
  soCollectionStatus: SoCollectionStatus;
  items: DealerOrderItem[];
  subtotal: number;
  commissionPercent: number;
  commissionAmount: number;
  netPayable: number;
  paidAmount: number;
  dueAmount: number;
  status: DealerOrderStatus;
  note: string;
  createdAt: string;
}

export interface ManagedDealer {
  _id: string;
  name: string;
  shopName: string;
  phone: string;
  email: string;
  district: string;
  zone: string;
  salesOfficerId: string | null;
  salesOfficerName: string;
  salesOfficerPhone: string;
  tier: DealerTier;
  commissionPercent: number;
  creditLimit: number;
  dueBalance: number;
  totalWholesale: number;
  totalOrders: number;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
}

export interface SalesOfficer {
  _id: string;
  name: string;
  role: string;
  phone: string;
  email: string;
}

export interface DealerSettlement {
  _id: string;
  referenceNo: string;
  dealerId: string;
  dealerName: string;
  submittedBy: string;
  amount: number;
  paymentMethod: "CASH" | "BANK" | "BKASH" | "NAGAD";
  status: SettlementStatus;
  approvedBy: string;
  note: string;
  createdAt: string;
}

export interface TierSetting {
  tier: DealerTier;
  label?: string;
  color?: TierColor;
  description?: string;
  minMonthlySales: number;
  commissionPercent: number;
  defaultCreditLimit: number;
}

export interface ProductCommissionOverride {
  productId: string;
  wholesalePrice?: number;
  useCustomCommission: boolean;
  commissionPercent: number;
  updatedAt: string;
}

export interface GeneralDealerPolicy {
  defaultCreditLimit: number;
  defaultCommissionPercent: number;
  enableProductWiseCommission: boolean;
  autoApproveDealerOrders: boolean;
  termsAndNotice: string;
}

const mem = {
  salesOfficers: [
    {
      _id: "so-dipu",
      name: "Dipu",
      role: "Purchase officer",
      phone: "01602047511",
      email: "dipu@autolab.com.bd",
    },
    {
      _id: "so-kamrul",
      name: "Kamrul Hasan",
      role: "Sales officer",
      phone: "01602047510",
      email: "kamrul@autolab.com.bd",
    },
    {
      _id: "so-tanvir",
      name: "Tanvir Ahmed",
      role: "Sales officer",
      phone: "01711223344",
      email: "tanvir@autolab.com.bd",
    },
  ] as SalesOfficer[],
  dealers: [
    {
      _id: "dlr-imran",
      name: "Imran",
      shopName: "Imran Motor Parts",
      phone: "01316995367",
      email: "admin@gmail.com",
      district: "Dhaka",
      zone: "DHAKA_SOUTH",
      salesOfficerId: "so-dipu",
      salesOfficerName: "Dipu",
      salesOfficerPhone: "01602047511",
      tier: "PLATINUM",
      commissionPercent: 5,
      creditLimit: 500000,
      dueBalance: 0,
      totalWholesale: 0,
      totalOrders: 0,
      status: "ACTIVE",
      createdAt: new Date().toISOString(),
    },
  ] as ManagedDealer[],
  settlements: [] as DealerSettlement[],
  orders: [] as DealerOrder[],
  orderSeq: 1001,
  tierSettings: [
    {
      tier: "PLATINUM",
      label: "PLATINUM",
      color: "purple",
      description: "সর্বোচ্চ সুবিধা এবং সর্বোচ্চ কমিশন রেট",
      minMonthlySales: 500000,
      commissionPercent: 10,
      defaultCreditLimit: 500000,
    },
    {
      tier: "GOLD",
      label: "GOLD",
      color: "amber",
      description: "মাঝারি থেকে বৃহৎ শোরুমের জন্য নির্ধারিত",
      minMonthlySales: 250000,
      commissionPercent: 7,
      defaultCreditLimit: 250000,
    },
    {
      tier: "SILVER",
      label: "SILVER",
      color: "slate",
      description: "নিয়মিত অর্ডার প্রদানকারী সকল ডিলার",
      minMonthlySales: 100000,
      commissionPercent: 5,
      defaultCreditLimit: 100000,
    },
    {
      tier: "STANDARD",
      label: "STANDARD",
      color: "blue",
      description: "নতুন বা প্রাথমিক পর্যায়ের ডিলার",
      minMonthlySales: 0,
      commissionPercent: 2,
      defaultCreditLimit: 50000,
    },
  ] as TierSetting[],
  productOverrides: {} as Record<string, ProductCommissionOverride>,
  generalPolicy: {
    defaultCreditLimit: 50000,
    defaultCommissionPercent: 2,
    enableProductWiseCommission: true,
    autoApproveDealerOrders: false,
    termsAndNotice: "ডিলারদের জন্য পাইকারি রেট ও কমিশন প্রযোজ্য।",
  } as GeneralDealerPolicy,
};

export function getDealershipOverview(filters?: {
  q?: string;
  tier?: string;
  status?: string;
  zone?: string;
}) {
  const q = filters?.q?.trim().toLowerCase() || "";
  const tier = filters?.tier || "ALL";
  const status = filters?.status || "ALL";
  const zone = filters?.zone || "ALL";

  const filteredDealers = mem.dealers.filter((d) => {
    if (tier !== "ALL" && d.tier !== tier) return false;
    if (status !== "ALL" && d.status !== status) return false;
    if (zone !== "ALL" && d.zone !== zone) return false;
    if (q) {
      return (
        d.shopName.toLowerCase().includes(q) ||
        d.name.toLowerCase().includes(q) ||
        d.phone.toLowerCase().includes(q) ||
        d.district.toLowerCase().includes(q) ||
        d.zone.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const zones = Array.from(
    new Set([
      "DHAKA_SOUTH",
      "DHAKA_NORTH",
      "JASHORE",
      "KHULNA",
      "RAJSHAHI",
      ...mem.dealers.map((d) => d.zone),
    ])
  );

  return {
    summary: {
      totalDealers: mem.dealers.length,
      totalDue: mem.dealers.reduce((sum, d) => sum + d.dueBalance, 0),
      totalWholesale: mem.dealers.reduce((sum, d) => sum + d.totalWholesale, 0),
      pendingSettlements: mem.settlements.filter((s) => s.status === "PENDING")
        .length,
    },
    dealers: filteredDealers,
    allDealers: mem.dealers,
    salesOfficers: mem.salesOfficers.map((so) => ({
      ...so,
      assignedDealers: mem.dealers.filter((d) => d.salesOfficerId === so._id),
    })),
    settlements: mem.settlements,
    tierSettings: mem.tierSettings,
    zones,
  };
}

export function createManagedDealer(input: {
  name: string;
  shopName: string;
  phone: string;
  email?: string;
  district?: string;
  zone?: string;
  salesOfficerId?: string;
  tier?: DealerTier;
  creditLimit?: number;
  commissionPercent?: number;
  dueBalance?: number;
}) {
  const tier = input.tier || "PLATINUM";
  const tierConfig = mem.tierSettings.find((t) => t.tier === tier);
  const so =
    mem.salesOfficers.find((s) => s._id === input.salesOfficerId) ||
    mem.salesOfficers[0];

  const created: ManagedDealer = {
    _id: `dlr-${randomUUID().slice(0, 8)}`,
    name: input.name.trim(),
    shopName: input.shopName.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || "",
    district: input.district?.trim() || "Dhaka",
    zone: (input.zone || "DHAKA_SOUTH").toUpperCase(),
    salesOfficerId: so ? so._id : null,
    salesOfficerName: so ? so.name : "Unassigned",
    salesOfficerPhone: so ? so.phone : "",
    tier,
    commissionPercent:
      input.commissionPercent ??
      tierConfig?.commissionPercent ??
      mem.generalPolicy.defaultCommissionPercent,
    creditLimit:
      input.creditLimit ??
      tierConfig?.defaultCreditLimit ??
      mem.generalPolicy.defaultCreditLimit,
    dueBalance: input.dueBalance ?? 0,
    totalWholesale: 0,
    totalOrders: 0,
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
  };

  mem.dealers.unshift(created);
  return created;
}

export function updateManagedDealer(
  id: string,
  patch: Partial<{
    name: string;
    shopName: string;
    phone: string;
    email: string;
    district: string;
    zone: string;
    tier: DealerTier;
    commissionPercent: number;
    creditLimit: number;
    dueBalance: number;
    status: "ACTIVE" | "INACTIVE";
  }>
) {
  const idx = mem.dealers.findIndex((d) => d._id === id);
  if (idx === -1) return null;
  mem.dealers[idx] = { ...mem.dealers[idx], ...patch };
  return mem.dealers[idx];
}

export function deleteManagedDealer(id: string) {
  const idx = mem.dealers.findIndex((d) => d._id === id);
  if (idx === -1) return false;
  mem.dealers.splice(idx, 1);
  return true;
}

export function transferSalesOfficer(input: {
  dealerId: string;
  toSalesOfficerId?: string;
  toDealerId?: string;
}) {
  const dealer = mem.dealers.find((d) => d._id === input.dealerId);
  if (!dealer) return null;

  if (input.toSalesOfficerId) {
    const targetSo = mem.salesOfficers.find(
      (s) => s._id === input.toSalesOfficerId
    );
    if (!targetSo) return null;
    dealer.salesOfficerId = targetSo._id;
    dealer.salesOfficerName = targetSo.name;
    dealer.salesOfficerPhone = targetSo.phone;
    return dealer;
  }

  if (input.toDealerId) {
    const targetDealer = mem.dealers.find((d) => d._id === input.toDealerId);
    if (!targetDealer) return null;
    targetDealer.salesOfficerId = dealer.salesOfficerId;
    targetDealer.salesOfficerName = dealer.salesOfficerName;
    targetDealer.salesOfficerPhone = dealer.salesOfficerPhone;
    return targetDealer;
  }

  return dealer;
}

export function createDealerSettlement(input: {
  dealerId: string;
  submittedBy?: string;
  amount: number;
  paymentMethod: DealerSettlement["paymentMethod"];
  referenceNo?: string;
  note?: string;
}) {
  const dealer = mem.dealers.find((d) => d._id === input.dealerId);
  if (!dealer) return null;

  const settlement: DealerSettlement = {
    _id: `stl-${randomUUID().slice(0, 8)}`,
    referenceNo:
      input.referenceNo?.trim() ||
      `STL-${Math.floor(100000 + Math.random() * 899999)}`,
    dealerId: dealer._id,
    dealerName: dealer.shopName,
    submittedBy: input.submittedBy?.trim() || dealer.name,
    amount: Math.max(0, Number(input.amount || 0)),
    paymentMethod: input.paymentMethod || "BANK",
    status: "PENDING",
    approvedBy: "",
    note: input.note?.trim() || "Wallet settlement request",
    createdAt: new Date().toISOString(),
  };

  mem.settlements.unshift(settlement);
  return settlement;
}

export function updateSettlementStatus(
  id: string,
  status: SettlementStatus,
  approvedBy = "Super Admin"
) {
  const settlement = mem.settlements.find((s) => s._id === id);
  if (!settlement) return null;

  const prevStatus = settlement.status;
  settlement.status = status;
  settlement.approvedBy = approvedBy;

  if (prevStatus !== "APPROVED" && status === "APPROVED") {
    const dealer = mem.dealers.find((d) => d._id === settlement.dealerId);
    if (dealer) {
      dealer.dueBalance = Math.max(0, dealer.dueBalance - settlement.amount);
      dealer.totalWholesale += settlement.amount;
    }
  }

  return settlement;
}

export function updateTierSettings(settings: TierSetting[]) {
  mem.tierSettings = settings;
  return mem.tierSettings;
}

// --- Dealer Settings & Commission (Tiers, Product Overrides, Policy) ---

export function getDealerSettings() {
  const tiers = mem.tierSettings.map((t) => ({
    ...t,
    label: t.label || String(t.tier),
    color: (t.color || "slate") as TierColor,
    description: t.description || "",
    dealerCount: mem.dealers.filter(
      (d) => String(d.tier).toUpperCase() === String(t.tier).toUpperCase()
    ).length,
  }));

  const productOverrides = Object.values(mem.productOverrides);
  const customOverrideCount = productOverrides.filter(
    (o) => o.useCustomCommission
  ).length;

  return {
    tiers,
    productOverrides,
    customOverrideCount,
    policy: mem.generalPolicy,
  };
}

export function upsertTierSetting(input: {
  originalTier?: string;
  tier: string;
  label?: string;
  color?: TierColor;
  description?: string;
  minMonthlySales?: number;
  commissionPercent?: number;
  defaultCreditLimit?: number;
}) {
  const code = String(input.tier || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");
  if (!code) return null;

  const entry: TierSetting = {
    tier: code,
    label: input.label?.trim() || code,
    color: input.color || "blue",
    description: input.description?.trim() || "",
    minMonthlySales: Math.max(0, Number(input.minMonthlySales || 0)),
    commissionPercent: Math.max(
      0,
      Math.min(100, Number(input.commissionPercent || 0))
    ),
    defaultCreditLimit: Math.max(0, Number(input.defaultCreditLimit || 0)),
  };

  const lookupKey = (input.originalTier || code).trim().toUpperCase();
  const idx = mem.tierSettings.findIndex(
    (t) => String(t.tier).toUpperCase() === lookupKey
  );
  if (idx >= 0) {
    mem.tierSettings[idx] = entry;
  } else {
    mem.tierSettings.push(entry);
  }
  return entry;
}

export function deleteTierSetting(tierCode: string) {
  const key = String(tierCode || "").trim().toUpperCase();
  const idx = mem.tierSettings.findIndex(
    (t) => String(t.tier).toUpperCase() === key
  );
  if (idx === -1) return false;
  mem.tierSettings.splice(idx, 1);
  return true;
}

export function saveProductCommissionOverride(input: {
  productId: string;
  wholesalePrice?: number;
  useCustomCommission: boolean;
  commissionPercent: number;
}) {
  const id = String(input.productId || "").trim();
  if (!id) return null;

  const entry: ProductCommissionOverride = {
    productId: id,
    wholesalePrice:
      typeof input.wholesalePrice === "number" && input.wholesalePrice >= 0
        ? input.wholesalePrice
        : undefined,
    useCustomCommission: Boolean(input.useCustomCommission),
    commissionPercent: Math.max(
      0,
      Math.min(100, Number(input.commissionPercent || 0))
    ),
    updatedAt: new Date().toISOString(),
  };

  mem.productOverrides[id] = entry;
  return entry;
}

export function bulkApplyProductCommission(input: {
  productIds: string[];
  useCustomCommission: boolean;
  commissionPercent: number;
}) {
  const ids = Array.isArray(input.productIds) ? input.productIds : [];
  const rate = Math.max(0, Math.min(100, Number(input.commissionPercent || 0)));
  const now = new Date().toISOString();

  for (const rawId of ids) {
    const id = String(rawId || "").trim();
    if (!id) continue;
    const prev = mem.productOverrides[id];
    mem.productOverrides[id] = {
      productId: id,
      wholesalePrice: prev?.wholesalePrice,
      useCustomCommission: Boolean(input.useCustomCommission),
      commissionPercent: rate,
      updatedAt: now,
    };
  }

  return { updatedCount: ids.length };
}

export function updateGeneralDealerPolicy(
  patch: Partial<GeneralDealerPolicy>
) {
  mem.generalPolicy = {
    defaultCreditLimit: Math.max(
      0,
      Number(patch.defaultCreditLimit ?? mem.generalPolicy.defaultCreditLimit)
    ),
    defaultCommissionPercent: Math.max(
      0,
      Math.min(
        100,
        Number(
          patch.defaultCommissionPercent ??
            mem.generalPolicy.defaultCommissionPercent
        )
      )
    ),
    enableProductWiseCommission: Boolean(
      patch.enableProductWiseCommission ??
        mem.generalPolicy.enableProductWiseCommission
    ),
    autoApproveDealerOrders: Boolean(
      patch.autoApproveDealerOrders ?? mem.generalPolicy.autoApproveDealerOrders
    ),
    termsAndNotice:
      typeof patch.termsAndNotice === "string"
        ? patch.termsAndNotice
        : mem.generalPolicy.termsAndNotice,
  };
  return mem.generalPolicy;
}

// --- Dealer & SO Wholesale Orders ---

export function getDealerOrders(filters?: {
  q?: string;
  dealerId?: string;
  status?: string;
  soCollection?: string;
}) {
  const q = filters?.q?.trim().toLowerCase() || "";
  const dealerId = filters?.dealerId || "ALL";
  const status = filters?.status || "ALL";
  const soCollection = filters?.soCollection || "ALL";

  const filtered = mem.orders.filter((o) => {
    if (dealerId !== "ALL" && o.dealerId !== dealerId) return false;
    if (status !== "ALL" && o.status !== status) return false;
    if (soCollection !== "ALL" && o.soCollectionStatus !== soCollection) {
      return false;
    }
    if (q) {
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.dealerShopName.toLowerCase().includes(q) ||
        o.dealerName.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.salesOfficerName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeOrders = mem.orders.filter((o) => o.status !== "CANCELLED");

  return {
    summary: {
      totalOrders: mem.orders.length,
      pendingOrders: mem.orders.filter((o) => o.status === "PENDING").length,
      totalCommission: activeOrders.reduce(
        (sum, o) => sum + o.commissionAmount,
        0
      ),
      totalNetPayable: activeOrders.reduce((sum, o) => sum + o.dueAmount, 0),
    },
    orders: filtered,
  };
}

export function createDealerOrder(input: {
  dealerId: string;
  salesOfficerId?: string | null;
  customerName?: string;
  customerPhone?: string;
  soCollectedCash?: boolean;
  items: Array<{
    productId: string;
    title: string;
    sku?: string;
    qty: number;
    unitPrice: number;
  }>;
  commissionPercent?: number;
  paidAmount?: number;
  note?: string;
}) {
  const dealer = mem.dealers.find((d) => d._id === input.dealerId);
  if (!dealer) return null;

  const rawItems = Array.isArray(input.items) ? input.items : [];
  const items: DealerOrderItem[] = rawItems
    .map((it) => {
      const qty = Math.max(1, Number(it.qty || 1));
      const unitPrice = Math.max(0, Number(it.unitPrice || 0));
      return {
        productId: String(it.productId || randomUUID().slice(0, 8)),
        title: String(it.title || "Item").trim(),
        sku: String(it.sku || "").trim(),
        qty,
        unitPrice,
        total: Math.round(qty * unitPrice),
      };
    })
    .filter((it) => it.title.length > 0 && it.qty > 0);

  if (items.length === 0) return "EMPTY_ITEMS" as const;

  const so = input.salesOfficerId
    ? mem.salesOfficers.find((s) => s._id === input.salesOfficerId) || null
    : null;

  const subtotal = items.reduce((sum, it) => sum + it.total, 0);
  const commissionPercent = Math.max(
    0,
    Math.min(100, Number(input.commissionPercent ?? dealer.commissionPercent ?? 0))
  );
  const commissionAmount = Math.round((subtotal * commissionPercent) / 100);
  const netPayable = Math.max(0, subtotal - commissionAmount);
  const paidAmount = Math.max(
    0,
    Math.min(netPayable, Math.round(Number(input.paidAmount || 0)))
  );
  const dueAmount = Math.max(0, netPayable - paidAmount);
  const soCollectedCash = Boolean(input.soCollectedCash);

  const soCollectionStatus: SoCollectionStatus = soCollectedCash
    ? "COLLECTED"
    : so
      ? "NOT_COLLECTED"
      : "DIRECT";

  const order: DealerOrder = {
    _id: `dord-${randomUUID().slice(0, 8)}`,
    orderNumber: `DLR-${mem.orderSeq++}`,
    dealerId: dealer._id,
    dealerName: dealer.name,
    dealerShopName: dealer.shopName,
    dealerZone: dealer.zone,
    dealerPhone: dealer.phone,
    salesOfficerId: so ? so._id : null,
    salesOfficerName: so ? so.name : "",
    salesOfficerPhone: so ? so.phone : "",
    customerName: input.customerName?.trim() || "",
    customerPhone: input.customerPhone?.trim() || "",
    soCollectedCash,
    soCollectionStatus,
    items,
    subtotal,
    commissionPercent,
    commissionAmount,
    netPayable,
    paidAmount,
    dueAmount,
    status: mem.generalPolicy.autoApproveDealerOrders ? "CONFIRMED" : "PENDING",
    note: input.note?.trim() || "",
    createdAt: new Date().toISOString(),
  };

  mem.orders.unshift(order);

  // Sync dealer aggregates
  dealer.dueBalance += dueAmount;
  dealer.totalWholesale += subtotal;
  dealer.totalOrders += 1;

  return order;
}

export function updateDealerOrderStatus(id: string, status: DealerOrderStatus) {
  const order = mem.orders.find((o) => o._id === id);
  if (!order) return null;

  const valid: DealerOrderStatus[] = [
    "PENDING",
    "CONFIRMED",
    "DELIVERED",
    "CANCELLED",
  ];
  if (!valid.includes(status)) return null;

  const prevStatus = order.status;
  order.status = status;

  const dealer = mem.dealers.find((d) => d._id === order.dealerId);
  if (dealer) {
    if (prevStatus !== "CANCELLED" && status === "CANCELLED") {
      dealer.dueBalance = Math.max(0, dealer.dueBalance - order.dueAmount);
      dealer.totalWholesale = Math.max(0, dealer.totalWholesale - order.subtotal);
      dealer.totalOrders = Math.max(0, dealer.totalOrders - 1);
    } else if (prevStatus === "CANCELLED" && status !== "CANCELLED") {
      dealer.dueBalance += order.dueAmount;
      dealer.totalWholesale += order.subtotal;
      dealer.totalOrders += 1;
    }
  }

  return order;
}

export function updateDealerOrderCollection(
  id: string,
  soCollectionStatus: SoCollectionStatus
) {
  const order = mem.orders.find((o) => o._id === id);
  if (!order) return null;

  const valid: SoCollectionStatus[] = [
    "DIRECT",
    "NOT_COLLECTED",
    "COLLECTED",
    "SETTLED",
  ];
  if (!valid.includes(soCollectionStatus)) return null;

  order.soCollectionStatus = soCollectionStatus;
  if (soCollectionStatus === "COLLECTED" || soCollectionStatus === "SETTLED") {
    order.soCollectedCash = true;
  } else if (soCollectionStatus === "NOT_COLLECTED") {
    order.soCollectedCash = false;
  }
  return order;
}

export function deleteDealerOrder(id: string) {
  const idx = mem.orders.findIndex((o) => o._id === id);
  if (idx === -1) return false;
  const [removed] = mem.orders.splice(idx, 1);
  if (removed.status !== "CANCELLED") {
    const dealer = mem.dealers.find((d) => d._id === removed.dealerId);
    if (dealer) {
      dealer.dueBalance = Math.max(0, dealer.dueBalance - removed.dueAmount);
      dealer.totalWholesale = Math.max(
        0,
        dealer.totalWholesale - removed.subtotal
      );
      dealer.totalOrders = Math.max(0, dealer.totalOrders - 1);
    }
  }
  return true;
}

export type AdminSectionKey =
  | "dashboard"
  | "pos"
  | "orders"
  | "quotations"
  | "returns"
  | "dealers"
  | "dealer-orders"
  | "dealer-ledger"
  | "dealer-settings"
  | "customers-all"
  | "customers-apps"
  | "customers-website"
  | "customers-wholesale"
  | "customers-retail"
  | "customers-dealer"
  | "products"
  | "categories"
  | "subcategories"
  | "childcategories"
  | "brands"
  | "barcode"
  | "coupons"
  | "reviews"
  | "stock"
  | "stock-transfers"
  | "suppliers"
  | "purchases"
  | "zones"
  | "branches"
  | "employees";

export type DateRangeKey = "today" | "7d" | "month" | "year" | "custom";

export interface AdminBranch {
  _id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  managerName: string;
  isActive: boolean;
}

export interface AdminProduct {
  _id: string;
  title: string;
  sku: string;
  brand: string;
  category: string;
  buyingPrice: number;
  sellingPrice: number;
  stock: number;
  lowStockThreshold: number;
  branchId: string;
  unit: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface AdminOrder {
  _id: string;
  orderNumber: string;
  branchId: string;
  customerName: string;
  customerPhone: string;
  channel: "pos" | "website" | "apps" | "dealer" | "wholesale" | "retail";
  paymentMethod: "CASH" | "BANK" | "BKASH" | "NAGAD" | "DUE";
  items: Array<{
    productId: string;
    title: string;
    qty: number;
    unitPrice: number;
    buyingPrice: number;
    total: number;
  }>;
  subtotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  profit: number;
  status: "COMPLETED" | "PENDING" | "PROCESSING" | "RETURNED" | "CANCELLED";
  createdAt: string;
}

export interface AdminPurchase {
  _id: string;
  invoiceNo: string;
  branchId: string;
  supplierName: string;
  supplierPhone: string;
  productId?: string;
  productTitle?: string;
  quantity: number;
  unitCost: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  status: "RECEIVED" | "PENDING" | "CANCELLED";
  createdAt: string;
}

export interface AdminQuotation {
  _id: string;
  quoteNo: string;
  branchId: string;
  customerName: string;
  customerPhone: string;
  itemsSummary: string;
  totalAmount: number;
  validUntil: string;
  status: "DRAFT" | "SENT" | "APPROVED" | "EXPIRED";
  createdAt: string;
}

export interface AdminDealer {
  _id: string;
  name: string;
  shopName: string;
  phone: string;
  address: string;
  district: string;
  creditLimit: number;
  dueBalance: number;
  totalPurchases: number;
  totalOrders: number;
  discountPercent: number;
  isActive: boolean;
}

export interface AdminCustomer {
  _id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  type: "apps" | "website" | "wholesale" | "retail";
  totalOrders: number;
  totalSpent: number;
  dueAmount: number;
}

export interface AdminEmployee {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role:
    | "Super Admin"
    | "Branch Manager"
    | "Sales Executive"
    | "Accountant"
    | "Store Keeper";
  branchId: string;
  salary: number;
  isActive: boolean;
}

export interface DashboardOverviewResponse {
  database: "postgresql" | "memory-fallback";
  branchId: string;
  range: string;
  kpis: {
    totalSales: number;
    ordersCompleted: number;
    salesGrowthPercent: number;
    totalPurchase: number;
    purchasesInvoiced: number;
    purchaseGrowthPercent: number;
    totalProfit: number;
    profitMarginPercent: number;
    profitGrowthPercent: number;
    customerDue: number;
    outstandingInvoices: number;
    totalPaid: number;
    stockValuation: number;
    productCount: number;
    totalStockPieces: number;
    lowStockCount: number;
  };
  counts: {
    quotations: number;
    returns: number;
    dealers: number;
    customers: number;
    employees: number;
    branches: number;
  };
  chartSeries: Array<{
    label: string;
    sales: number;
    purchase: number;
    profit: number;
  }>;
  branches: AdminBranch[];
  recentOrders: AdminOrder[];
  lowStockProducts: AdminProduct[];
}

export interface AdminCategoryRecord {
  _id: string;
  title: string;
  slug: string;
  level: 0 | 1 | 2;
  parentId: string | null;
  status: "ACTIVE" | "HIDDEN";
}

export interface AdminBrandRecord {
  _id: string;
  name: string;
  slug: string;
  origin: string;
  productCount: number;
  isActive: boolean;
}

export interface AdminCouponRecord {
  _id: string;
  code: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  minSpend: number;
  usageLimit: number;
  usedCount: number;
  expiresAt: string;
  isActive: boolean;
}

export interface AdminReviewRecord {
  _id: string;
  productTitle: string;
  customerName: string;
  rating: number;
  comment: string;
  status: "APPROVED" | "PENDING" | "HIDDEN";
  createdAt: string;
}

export interface AdminStockTransferRecord {
  _id: string;
  transferNo: string;
  productTitle: string;
  fromBranch: string;
  toBranch: string;
  quantity: number;
  status: "COMPLETED" | "PENDING";
  createdAt: string;
}

export interface AdminSupplierRecord {
  _id: string;
  name: string;
  companyName: string;
  phone: string;
  address: string;
  dueBalance: number;
  totalPurchased: number;
  isActive: boolean;
}

export interface AdminZoneRecord {
  _id: string;
  name: string;
  code: string;
  districts: string;
  deliveryCharge: number;
  isActive: boolean;
}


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

export interface ManagedDealerRecord {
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

export interface SalesOfficerWithDealers {
  _id: string;
  name: string;
  role: string;
  phone: string;
  email: string;
  assignedDealers: ManagedDealerRecord[];
}

export interface DealerSettlementRecord {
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

export interface DealerTierSetting {
  tier: DealerTier;
  label?: string;
  color?: TierColor;
  description?: string;
  minMonthlySales: number;
  commissionPercent: number;
  defaultCreditLimit: number;
  dealerCount?: number;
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

export interface DealerSettingsResponse {
  tiers: Array<
    DealerTierSetting & {
      label: string;
      color: TierColor;
      description: string;
      dealerCount: number;
    }
  >;
  productOverrides: ProductCommissionOverride[];
  customOverrideCount: number;
  policy: GeneralDealerPolicy;
}

export interface DealershipOverviewResponse {
  summary: {
    totalDealers: number;
    totalDue: number;
    totalWholesale: number;
    pendingSettlements: number;
  };
  dealers: ManagedDealerRecord[];
  allDealers: ManagedDealerRecord[];
  salesOfficers: SalesOfficerWithDealers[];
  settlements: DealerSettlementRecord[];
  tierSettings: DealerTierSetting[];
  zones: string[];
}

export type DealerOrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "DELIVERED"
  | "CANCELLED";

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

export interface DealerOrderRecord {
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

export interface DealerOrdersResponse {
  summary: {
    totalOrders: number;
    pendingOrders: number;
    totalCommission: number;
    totalNetPayable: number;
  };
  orders: DealerOrderRecord[];
}

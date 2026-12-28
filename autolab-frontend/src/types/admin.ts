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
  | "stock"
  | "purchases"
  | "employees"
  | "branches";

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

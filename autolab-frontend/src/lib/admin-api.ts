import type {
  AdminBranch,
  AdminBrandRecord,
  AdminCategoryRecord,
  AdminCouponRecord,
  AdminCustomer,
  AdminDealer,
  AdminEmployee,
  AdminOrder,
  AdminProduct,
  AdminPurchase,
  AdminQuotation,
  AdminReviewRecord,
  AdminStockTransferRecord,
  AdminSupplierRecord,
  AdminZoneRecord,
  CustomerReturnRecord,
  CustomerReturnStatus,
  DashboardOverviewResponse,
  DateRangeKey,
  DealerOrderRecord,
  DealerOrdersResponse,
  DealerOrderStatus,
  DealerSettingsResponse,
  DealerSettlementRecord,
  DealerTier,
  DealerTierSetting,
  DealershipOverviewResponse,
  GeneralDealerPolicy,
  InvestorApplicationRecord,
  InvestorPlan,
  InvestorsListResponse,
  InvestorStatus,
  ManagedDealerRecord,
  NotificationsResponse,
  NotificationType,
  ProductCommissionOverride,
  RefundMethod,
  ReturnsOverviewResponse,
  SettlementStatus,
  SoCollectionStatus,
  StockAdjustmentType,
  SupplierReturnRecord,
  TierColor,
  ZoneResolveResponse,
  ZoneType,
} from "@/types/admin";

export const ADMIN_API_BASE =
  process.env.NEXT_PUBLIC_ADMIN_API_URL || "http://localhost:5000/api/v1";

export const ADMIN_TOKEN_STORAGE_KEY = "autolab_admin_token";

export function getStoredAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAdminToken(token: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredAdminToken();
  const res = await fetch(`${ADMIN_API_BASE}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.message || `API error (${res.status})`);
  }
  const json = await res.json();
  return json.data as T;
}

export const adminApi = {
  login(email: string, password: string) {
    return request<{
      token: string;
      user: { id: string; name: string; email: string; role: string };
    }>("/auth/admin/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  me() {
    return request<{ id: string; name: string; email: string; role: string }>(
      "/auth/admin/me"
    );
  },

  getOverview(params: {
    branchId: string;
    range: DateRangeKey;
    startDate?: string;
    endDate?: string;
  }) {
    const qs = new URLSearchParams({
      branchId: params.branchId,
      range: params.range,
    });
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    return request<DashboardOverviewResponse>(
      `/dashboard/overview?${qs.toString()}`
    );
  },

  getOrders(branchId?: string, status?: string, q?: string) {
    const qs = new URLSearchParams();
    if (branchId && branchId !== "all") qs.set("branchId", branchId);
    if (status && status !== "ALL") qs.set("status", status);
    if (q) qs.set("q", q);
    return request<AdminOrder[]>(`/orders${qs.toString() ? `?${qs}` : ""}`);
  },

  createOrder(payload: {
    branchId: string;
    customerName: string;
    customerPhone: string;
    channel: AdminOrder["channel"];
    paymentMethod: AdminOrder["paymentMethod"];
    productId: string;
    qty: number;
    discount?: number;
    paidAmount?: number;
  }) {
    return request<AdminOrder>("/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateOrderStatus(id: string, status: AdminOrder["status"]) {
    return request<AdminOrder>(`/orders/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  payOrder(
    id: string,
    amount: number,
    paymentMethod?: AdminOrder["paymentMethod"]
  ) {
    return request<AdminOrder>(`/orders/${id}/payment`, {
      method: "POST",
      body: JSON.stringify({ amount, paymentMethod }),
    });
  },

  getQuotations(branchId?: string) {
    const qs = branchId && branchId !== "all" ? `?branchId=${branchId}` : "";
    return request<AdminQuotation[]>(`/quotations${qs}`);
  },

  createQuotation(payload: {
    branchId: string;
    customerName: string;
    customerPhone?: string;
    itemsSummary: string;
    totalAmount: number;
    validUntil?: string;
  }) {
    return request<AdminQuotation>("/quotations", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getDealers() {
    return request<AdminDealer[]>("/dealers");
  },

  createDealer(payload: Omit<AdminDealer, "_id">) {
    return request<AdminDealer>("/dealers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  payDealer(id: string, amount: number) {
    return request<AdminDealer>(`/dealers/${id}/payment`, {
      method: "POST",
      body: JSON.stringify({ amount }),
    });
  },

  getCustomers(type?: string, q?: string) {
    const qs = new URLSearchParams();
    if (type && type !== "all") qs.set("type", type);
    if (q) qs.set("q", q);
    return request<AdminCustomer[]>(
      `/customers${qs.toString() ? `?${qs}` : ""}`
    );
  },

  createCustomer(payload: Omit<AdminCustomer, "_id">) {
    return request<AdminCustomer>("/customers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  payCustomer(id: string, amount: number) {
    return request<AdminCustomer>(`/customers/${id}/payment`, {
      method: "POST",
      body: JSON.stringify({ amount }),
    });
  },

  getProducts(branchId?: string, q?: string) {
    const qs = new URLSearchParams();
    if (branchId && branchId !== "all") qs.set("branchId", branchId);
    if (q) qs.set("q", q);
    return request<AdminProduct[]>(
      `/products${qs.toString() ? `?${qs}` : ""}`
    );
  },

  createProduct(payload: Omit<AdminProduct, "_id">) {
    return request<AdminProduct>("/products", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateStock(id: string, stock: number) {
    return request<AdminProduct>(`/products/${id}/stock`, {
      method: "PATCH",
      body: JSON.stringify({ stock }),
    });
  },

  updateProductImage(id: string, image: string) {
    return request<AdminProduct>(`/products/${id}/image`, {
      method: "PATCH",
      body: JSON.stringify({ image }),
    });
  },

  updateProduct(id: string, payload: Partial<Omit<AdminProduct, "_id">>) {
    return request<AdminProduct>(`/products/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteProduct(id: string) {
    return request<{ deleted: boolean; id: string }>(`/products/${id}`, {
      method: "DELETE",
    });
  },

  getPurchases(branchId?: string) {
    const qs = branchId && branchId !== "all" ? `?branchId=${branchId}` : "";
    return request<AdminPurchase[]>(`/purchases${qs}`);
  },

  createPurchase(payload: {
    branchId: string;
    supplierName: string;
    supplierPhone?: string;
    productId?: string;
    productTitle?: string;
    quantity: number;
    unitCost: number;
    paidAmount?: number;
  }) {
    return request<AdminPurchase>("/purchases", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getBranches() {
    return request<AdminBranch[]>("/branches");
  },

  createBranch(payload: Omit<AdminBranch, "_id">) {
    return request<AdminBranch>("/branches", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getEmployees(branchId?: string) {
    const qs = branchId && branchId !== "all" ? `?branchId=${branchId}` : "";
    return request<AdminEmployee[]>(`/employees${qs}`);
  },

  createEmployee(payload: Omit<AdminEmployee, "_id">) {
    return request<AdminEmployee>("/employees", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // --- New Product, Stock, Supplier & Zone Modules ---
  getCategories(level?: number) {
    const qs = typeof level === "number" ? `?level=${level}` : "";
    return request<AdminCategoryRecord[]>(`/categories${qs}`);
  },
  createCategory(payload: { title: string; level: 0 | 1 | 2; parentId?: string | null }) {
    return request<AdminCategoryRecord>("/categories", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getBrands() {
    return request<AdminBrandRecord[]>("/brands");
  },
  createBrand(payload: { name: string; origin?: string }) {
    return request<AdminBrandRecord>("/brands", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getCoupons() {
    return request<AdminCouponRecord[]>("/coupons");
  },
  createCoupon(payload: {
    code: string;
    discountType: "PERCENT" | "FIXED";
    discountValue: number;
    minSpend?: number;
    usageLimit?: number;
    expiresAt?: string;
  }) {
    return request<AdminCouponRecord>("/coupons", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  toggleCoupon(id: string) {
    return request<AdminCouponRecord>(`/coupons/${id}/toggle`, {
      method: "PATCH",
    });
  },

  getReviews() {
    return request<AdminReviewRecord[]>("/reviews");
  },
  updateReviewStatus(id: string, status: AdminReviewRecord["status"]) {
    return request<AdminReviewRecord>(`/reviews/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  getTransfers() {
    return request<AdminStockTransferRecord[]>("/stock-transfers");
  },
  createTransfer(payload: {
    productTitle: string;
    fromBranch: string;
    toBranch: string;
    quantity: number;
  }) {
    return request<AdminStockTransferRecord>("/stock-transfers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getSuppliers() {
    return request<AdminSupplierRecord[]>("/suppliers");
  },
  createSupplier(payload: {
    name: string;
    companyName: string;
    phone: string;
    address?: string;
  }) {
    return request<AdminSupplierRecord>("/suppliers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getZones(params?: { type?: ZoneType; activeOnly?: boolean }) {
    const qs = new URLSearchParams();
    if (params?.type) qs.set("type", params.type);
    if (params?.activeOnly) qs.set("activeOnly", "true");
    return request<AdminZoneRecord[]>(
      `/zones${qs.toString() ? `?${qs.toString()}` : ""}`
    );
  },
  getBangladeshDivisions() {
    return request<AdminZoneRecord[]>("/zones/divisions");
  },
  resolveZone(address: string) {
    const qs = new URLSearchParams({ address });
    return request<ZoneResolveResponse>(`/zones/resolve?${qs.toString()}`);
  },
  createZone(payload: {
    name: string;
    code: string;
    bnName?: string;
    districts?: string;
    deliveryCharge?: number;
  }) {
    return request<AdminZoneRecord>("/zones", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // --- Full Dealership Management API ---
  getDealershipOverview(params: {
    q?: string;
    tier?: string;
    status?: string;
    zone?: string;
  }) {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.tier && params.tier !== "ALL") qs.set("tier", params.tier);
    if (params.status && params.status !== "ALL") qs.set("status", params.status);
    if (params.zone && params.zone !== "ALL") qs.set("zone", params.zone);
    return request<DealershipOverviewResponse>(
      `/dealership/overview${qs.toString() ? `?${qs}` : ""}`
    );
  },
  createManagedDealer(payload: {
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
    return request<ManagedDealerRecord>("/dealership/dealers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateManagedDealer(id: string, patch: Partial<ManagedDealerRecord>) {
    return request<ManagedDealerRecord>(`/dealership/dealers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  },
  deleteManagedDealer(id: string) {
    return request<{ deleted: boolean }>(`/dealership/dealers/${id}`, {
      method: "DELETE",
    });
  },
  transferSalesOfficer(payload: {
    dealerId: string;
    toSalesOfficerId?: string;
    toDealerId?: string;
  }) {
    return request<ManagedDealerRecord>("/dealership/so-transfer", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  createSettlement(payload: {
    dealerId: string;
    submittedBy?: string;
    amount: number;
    paymentMethod: DealerSettlementRecord["paymentMethod"];
    referenceNo?: string;
    note?: string;
  }) {
    return request<DealerSettlementRecord>("/dealership/settlements", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateSettlementStatus(id: string, status: SettlementStatus) {
    return request<DealerSettlementRecord>(
      `/dealership/settlements/${id}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status, approvedBy: "Super Admin" }),
      }
    );
  },
  updateTierSettings(settings: DealerTierSetting[]) {
    return request<DealerTierSetting[]>("/dealership/tier-settings", {
      method: "PUT",
      body: JSON.stringify({ settings }),
    });
  },

  // --- Dealer & SO Wholesale Orders ---
  getDealerOrders(params: {
    q?: string;
    dealerId?: string;
    status?: string;
    soCollection?: string;
  }) {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.dealerId && params.dealerId !== "ALL") {
      qs.set("dealerId", params.dealerId);
    }
    if (params.status && params.status !== "ALL") qs.set("status", params.status);
    if (params.soCollection && params.soCollection !== "ALL") {
      qs.set("soCollection", params.soCollection);
    }
    return request<DealerOrdersResponse>(
      `/dealership/orders${qs.toString() ? `?${qs}` : ""}`
    );
  },
  createDealerOrder(payload: {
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
    return request<DealerOrderRecord>("/dealership/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateDealerOrderStatus(id: string, status: DealerOrderStatus) {
    return request<DealerOrderRecord>(`/dealership/orders/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
  updateDealerOrderCollection(
    id: string,
    soCollectionStatus: SoCollectionStatus
  ) {
    return request<DealerOrderRecord>(`/dealership/orders/${id}/collection`, {
      method: "PATCH",
      body: JSON.stringify({ soCollectionStatus }),
    });
  },
  deleteDealerOrder(id: string) {
    return request<{ deleted: boolean }>(`/dealership/orders/${id}`, {
      method: "DELETE",
    });
  },

  // --- Dealer Settings & Commission ---
  getDealerSettings() {
    return request<DealerSettingsResponse>("/dealership/settings");
  },
  upsertTierSetting(payload: {
    originalTier?: string;
    tier: string;
    label?: string;
    color?: TierColor;
    description?: string;
    minMonthlySales: number;
    commissionPercent: number;
    defaultCreditLimit: number;
  }) {
    return request<DealerTierSetting>("/dealership/settings/tiers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteTierSetting(tier: string) {
    return request<{ deleted: boolean }>(
      `/dealership/settings/tiers/${encodeURIComponent(tier)}`,
      { method: "DELETE" }
    );
  },
  saveProductOverride(payload: {
    productId: string;
    wholesalePrice?: number;
    useCustomCommission: boolean;
    commissionPercent: number;
  }) {
    return request<ProductCommissionOverride>(
      `/dealership/settings/product-overrides/${encodeURIComponent(
        payload.productId
      )}`,
      {
        method: "PUT",
        body: JSON.stringify({
          wholesalePrice: payload.wholesalePrice,
          useCustomCommission: payload.useCustomCommission,
          commissionPercent: payload.commissionPercent,
        }),
      }
    );
  },
  bulkApplyProductOverride(payload: {
    productIds: string[];
    useCustomCommission: boolean;
    commissionPercent: number;
  }) {
    return request<{ updatedCount: number }>(
      "/dealership/settings/product-overrides/bulk",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },
  updateGeneralPolicy(payload: GeneralDealerPolicy) {
    return request<GeneralDealerPolicy>("/dealership/settings/policy", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  // --- Order Returns & RMA / Supplier Purchase Returns & Stock Adjustments ---
  getReturnsOverview(params: {
    branchId?: string;
    dateFilter?: string;
    startDate?: string;
    endDate?: string;
    q?: string;
  }) {
    const qs = new URLSearchParams();
    if (params.branchId && params.branchId !== "all") {
      qs.set("branchId", params.branchId);
    }
    if (params.dateFilter && params.dateFilter !== "all") {
      qs.set("dateFilter", params.dateFilter);
    }
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.q) qs.set("q", params.q);
    return request<ReturnsOverviewResponse>(
      `/returns/overview${qs.toString() ? `?${qs.toString()}` : ""}`
    );
  },

  createCustomerReturn(payload: {
    orderId: string;
    reasonCode?: string;
    reason?: string;
    refundMethod?: RefundMethod;
    notes?: string;
    restoreStock?: boolean;
    returnAmount?: number;
    items?: Array<{
      productId: string;
      returnQty: number;
      restoreStock?: boolean;
    }>;
  }) {
    return request<CustomerReturnRecord>("/returns/customer", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateCustomerReturn(
    id: string,
    payload: {
      reasonCode?: string;
      reason?: string;
      status?: CustomerReturnStatus;
      refundMethod?: RefundMethod;
      returnAmount?: number;
      notes?: string;
    }
  ) {
    return request<CustomerReturnRecord>(`/returns/customer/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteCustomerReturn(id: string, revert = true) {
    return request<{ deleted: boolean }>(
      `/returns/customer/${encodeURIComponent(id)}?revert=${revert}`,
      { method: "DELETE" }
    );
  },

  createSupplierReturn(payload: {
    type: StockAdjustmentType;
    branchId?: string;
    purchaseId?: string;
    supplierName?: string;
    supplierPhone?: string;
    productId: string;
    quantity: number;
    unitCost?: number;
    reasonCode?: string;
    reason?: string;
    notes?: string;
    markPurchaseCancelled?: boolean;
  }) {
    return request<SupplierReturnRecord>("/returns/supplier", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateSupplierReturn(
    id: string,
    payload: {
      supplierName?: string;
      supplierPhone?: string;
      reason?: string;
      status?: SupplierReturnRecord["status"];
      notes?: string;
      unitCost?: number;
    }
  ) {
    return request<SupplierReturnRecord>(
      `/returns/supplier/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    );
  },

  deleteSupplierReturn(id: string, reverse = true) {
    return request<{ deleted: boolean }>(
      `/returns/supplier/${encodeURIComponent(id)}?reverse=${reverse}`,
      { method: "DELETE" }
    );
  },

  // --- Investor Applications (Public apply, Admin-only review/actions) ---
  applyInvestor(payload: {
    fullName: string;
    phone: string;
    email: string;
    city: string;
    investmentAmount: number;
    plan: InvestorPlan;
    organization?: string;
    nidNumber?: string;
    message: string;
  }) {
    return request<InvestorApplicationRecord>("/investors/apply", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  getInvestors(params: { status?: string; q?: string }) {
    const qs = new URLSearchParams();
    if (params.status && params.status !== "ALL") qs.set("status", params.status);
    if (params.q) qs.set("q", params.q);
    return request<InvestorsListResponse>(
      `/investors${qs.toString() ? `?${qs}` : ""}`
    );
  },
  getInvestorById(id: string) {
    return request<InvestorApplicationRecord>(`/investors/${id}`);
  },
  updateInvestorStatus(id: string, status: InvestorStatus, adminNote?: string) {
    return request<InvestorApplicationRecord>(`/investors/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, adminNote }),
    });
  },
  deleteInvestor(id: string) {
    return request<{ deleted: boolean }>(`/investors/${id}`, {
      method: "DELETE",
    });
  },

  // --- Per-User & Role-Based Notifications ---
  getNotifications(params: {
    role: "admin" | "user";
    email?: string;
    type?: string;
    limit?: number;
  }) {
    const qs = new URLSearchParams({ role: params.role });
    if (params.email) qs.set("email", params.email);
    if (params.type && params.type !== "ALL") qs.set("type", params.type);
    if (params.limit) qs.set("limit", String(params.limit));
    return request<NotificationsResponse>(`/notifications?${qs}`);
  },
  createNotification(payload: {
    type: NotificationType;
    audience: "ALL" | "ADMIN" | "USER";
    targetEmail?: string | null;
    title: string;
    message: string;
    linkSection?: string;
    linkHref?: string;
  }) {
    return request<unknown>("/notifications", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  markNotificationRead(id: string, role: "admin" | "user", email?: string) {
    return request<{ _id: string; isRead: boolean }>(
      `/notifications/${encodeURIComponent(id)}/read`,
      {
        method: "PATCH",
        body: JSON.stringify({ role, email }),
      }
    );
  },
  markAllNotificationsRead(role: "admin" | "user", email?: string) {
    return request<{ updated: number }>("/notifications/read-all", {
      method: "PATCH",
      body: JSON.stringify({ role, email }),
    });
  },
  deleteNotification(id: string) {
    return request<{ deleted: boolean }>(
      `/notifications/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
  },
};

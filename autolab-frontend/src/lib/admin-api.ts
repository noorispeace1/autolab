import type {
  AdminBranch,
  AdminCustomer,
  AdminDealer,
  AdminEmployee,
  AdminOrder,
  AdminProduct,
  AdminPurchase,
  AdminQuotation,
  DashboardOverviewResponse,
  DateRangeKey,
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
};

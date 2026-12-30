"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  FileText,
  Package,
  Plus,
  RotateCcw,
  ShoppingCart,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { adminApi } from "@/lib/admin-api";
import type {
  AdminBranch,
  AdminEmployee,
  AdminOrder,
  AdminProduct,
  AdminPurchase,
  AdminQuotation,
  AdminSectionKey,
} from "@/types/admin";

interface SectionViewProps {
  section: Exclude<
    AdminSectionKey,
    | "dashboard"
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
    | "investors"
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
  `৳ ${Number(v || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export function AdminSectionViews({
  section,
  branchId,
  globalSearch,
  branches,
  onDataChanged,
}: SectionViewProps) {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [purchases, setPurchases] = useState<AdminPurchase[]>([]);
  const [quotations, setQuotations] = useState<AdminQuotation[]>([]);
  const [employees, setEmployees] = useState<AdminEmployee[]>([]);
  const [branchList, setBranchList] = useState<AdminBranch[]>(branches);
  const [loading, setLoading] = useState(false);

  // Form States
  const [posForm, setPosForm] = useState({
    customerName: "",
    customerPhone: "",
    channel: "pos" as AdminOrder["channel"],
    paymentMethod: "CASH" as AdminOrder["paymentMethod"],
    productId: "",
    qty: 1,
    discount: 0,
  });

  const [quoteForm, setQuoteForm] = useState({
    customerName: "",
    customerPhone: "",
    itemsSummary: "",
    totalAmount: "",
  });

  const [productForm, setProductForm] = useState({
    title: "",
    sku: "",
    brand: "TVS",
    category: "Spare Parts",
    buyingPrice: "",
    sellingPrice: "",
    stock: "10",
  });

  const [purchaseForm, setPurchaseForm] = useState({
    supplierName: "",
    productId: "",
    quantity: "10",
    unitCost: "",
  });

  const [employeeForm, setEmployeeForm] = useState({
    name: "",
    email: "",
    phone: "",
    role: "Sales Executive" as AdminEmployee["role"],
    salary: "20000",
  });

  const [branchForm, setBranchForm] = useState({
    name: "",
    code: "",
    address: "",
    phone: "",
    managerName: "",
  });

  const refreshActiveSection = async () => {
    setLoading(true);
    try {
      if (
        section === "pos" ||
        section === "orders" ||
        section === "returns"
      ) {
        const [ords, prds] = await Promise.all([
          adminApi.getOrders(
            branchId,
            section === "returns" ? "RETURNED" : "ALL",
            globalSearch
          ),
          adminApi.getProducts(branchId),
        ]);
        setOrders(ords);
        setProducts(prds);
        if (!posForm.productId && prds[0]) {
          setPosForm((prev) => ({ ...prev, productId: prds[0]._id }));
        }
      } else if (section === "quotations") {
        setQuotations(await adminApi.getQuotations(branchId));
      } else if (section === "stock") {
        setProducts(await adminApi.getProducts(branchId, globalSearch));
      } else if (section === "purchases") {
        const [purs, prds] = await Promise.all([
          adminApi.getPurchases(branchId),
          adminApi.getProducts(branchId),
        ]);
        setPurchases(purs);
        setProducts(prds);
        if (!purchaseForm.productId && prds[0]) {
          setPurchaseForm((prev) => ({ ...prev, productId: prds[0]._id }));
        }
      } else if (section === "employees") {
        setEmployees(await adminApi.getEmployees(branchId));
      } else if (section === "branches") {
        setBranchList(await adminApi.getBranches());
      }
    } catch (err) {
      toast.error((err as Error).message || "Could not load section data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      void refreshActiveSection();
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, branchId, globalSearch]);

  const activeBranchId =
    branchId === "all" ? branches[0]?._id || "branch-jashore" : branchId;

  const handleCreatePosOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!posForm.customerName.trim() || !posForm.productId) {
      toast.error("Please enter customer name and select a product");
      return;
    }
    try {
      await adminApi.createOrder({
        branchId: activeBranchId,
        customerName: posForm.customerName,
        customerPhone: posForm.customerPhone,
        channel: posForm.channel,
        paymentMethod: posForm.paymentMethod,
        productId: posForm.productId,
        qty: Number(posForm.qty || 1),
        discount: Number(posForm.discount || 0),
      });
      toast.success("Order created and stock updated!");
      setPosForm((prev) => ({
        ...prev,
        customerName: "",
        customerPhone: "",
        qty: 1,
        discount: 0,
      }));
      await refreshActiveSection();
      onDataChanged();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const handleStatusChange = async (id: string, status: AdminOrder["status"]) => {
    try {
      await adminApi.updateOrderStatus(id, status);
      toast.success(`Order marked as ${status}`);
      await refreshActiveSection();
      onDataChanged();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const handleCreateQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createQuotation({
        branchId: activeBranchId,
        customerName: quoteForm.customerName,
        customerPhone: quoteForm.customerPhone,
        itemsSummary: quoteForm.itemsSummary,
        totalAmount: Number(quoteForm.totalAmount || 0),
      });
      toast.success("Quotation created!");
      setQuoteForm({
        customerName: "",
        customerPhone: "",
        itemsSummary: "",
        totalAmount: "",
      });
      await refreshActiveSection();
      onDataChanged();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createProduct({
        title: productForm.title,
        sku: productForm.sku || `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
        brand: productForm.brand,
        category: productForm.category,
        buyingPrice: Number(productForm.buyingPrice || 0),
        sellingPrice: Number(productForm.sellingPrice || 0),
        stock: Number(productForm.stock || 0),
        lowStockThreshold: 5,
        branchId: activeBranchId,
        unit: "Pcs",
        status: "ACTIVE",
      });
      toast.success("Product added to stock!");
      setProductForm({
        title: "",
        sku: "",
        brand: "TVS",
        category: "Spare Parts",
        buyingPrice: "",
        sellingPrice: "",
        stock: "10",
      });
      await refreshActiveSection();
      onDataChanged();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const handleAdjustStock = async (product: AdminProduct, delta: number) => {
    try {
      await adminApi.updateStock(product._id, Math.max(0, product.stock + delta));
      await refreshActiveSection();
      onDataChanged();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const handleCreatePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createPurchase({
        branchId: activeBranchId,
        supplierName: purchaseForm.supplierName,
        productId: purchaseForm.productId,
        quantity: Number(purchaseForm.quantity || 1),
        unitCost: Number(purchaseForm.unitCost || 0),
      });
      toast.success("Purchase recorded & product stock increased!");
      setPurchaseForm((prev) => ({
        ...prev,
        supplierName: "",
        quantity: "10",
        unitCost: "",
      }));
      await refreshActiveSection();
      onDataChanged();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createEmployee({
        name: employeeForm.name,
        email: employeeForm.email,
        phone: employeeForm.phone,
        role: employeeForm.role,
        branchId: activeBranchId,
        salary: Number(employeeForm.salary || 0),
        isActive: true,
      });
      toast.success("Employee added!");
      setEmployeeForm({
        name: "",
        email: "",
        phone: "",
        role: "Sales Executive",
        salary: "20000",
      });
      await refreshActiveSection();
      onDataChanged();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createBranch({
        ...branchForm,
        isActive: true,
      });
      toast.success("Branch added!");
      setBranchForm({
        name: "",
        code: "",
        address: "",
        phone: "",
        managerName: "",
      });
      await refreshActiveSection();
      onDataChanged();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  // --- POS / Create Order ---
  if (section === "pos") {
    const selectedProduct = products.find((p) => p._id === posForm.productId);
    const estTotal = Math.max(
      0,
      (selectedProduct?.sellingPrice || 0) * Number(posForm.qty || 1) -
        Number(posForm.discount || 0)
    );

    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
            <ShoppingCart className="w-5 h-5 text-red-600" />
            <span>POS / Create Order (নতুন সেল)</span>
          </h3>

          <form
            onSubmit={handleCreatePosOrder}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5"
          >
            <Input
              required
              placeholder="Customer Name"
              value={posForm.customerName}
              onChange={(e) =>
                setPosForm((p) => ({ ...p, customerName: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              placeholder="Phone (01XXXXXXXXX)"
              value={posForm.customerPhone}
              onChange={(e) =>
                setPosForm((p) => ({ ...p, customerPhone: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <select
              value={posForm.productId}
              onChange={(e) =>
                setPosForm((p) => ({ ...p, productId: e.target.value }))
              }
              className="h-10 rounded-xl border border-input bg-white px-3 text-sm"
            >
              {products.map((prd) => (
                <option key={prd._id} value={prd._id}>
                  {prd.title} (৳{prd.sellingPrice} • Stock: {prd.stock})
                </option>
              ))}
            </select>
            <select
              value={posForm.channel}
              onChange={(e) =>
                setPosForm((p) => ({
                  ...p,
                  channel: e.target.value as AdminOrder["channel"],
                }))
              }
              className="h-10 rounded-xl border border-input bg-white px-3 text-sm"
            >
              <option value="pos">POS Counter</option>
              <option value="website">Website</option>
              <option value="apps">Mobile App</option>
              <option value="dealer">Dealer Order</option>
              <option value="wholesale">Wholesale</option>
              <option value="retail">Retail</option>
            </select>
            <select
              value={posForm.paymentMethod}
              onChange={(e) =>
                setPosForm((p) => ({
                  ...p,
                  paymentMethod: e.target.value as AdminOrder["paymentMethod"],
                }))
              }
              className="h-10 rounded-xl border border-input bg-white px-3 text-sm"
            >
              <option value="CASH">Cash</option>
              <option value="BKASH">bKash</option>
              <option value="NAGAD">Nagad</option>
              <option value="BANK">Bank</option>
              <option value="DUE">Credit / Due</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                min={1}
                placeholder="Qty"
                value={posForm.qty}
                onChange={(e) =>
                  setPosForm((p) => ({ ...p, qty: Number(e.target.value) }))
                }
                className="h-10 rounded-xl"
              />
              <Input
                type="number"
                min={0}
                placeholder="Discount ৳"
                value={posForm.discount}
                onChange={(e) =>
                  setPosForm((p) => ({
                    ...p,
                    discount: Number(e.target.value),
                  }))
                }
                className="h-10 rounded-xl"
              />
            </div>

            <div className="md:col-span-2 lg:col-span-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="text-sm text-slate-600">
                Payable Total:{" "}
                <span className="text-xl font-black text-red-600">
                  {fmtBDT(estTotal)}
                </span>
              </div>
              <Button
                type="submit"
                className="h-10 px-6 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Complete Order
              </Button>
            </div>
          </form>
        </div>

        <OrdersTable
          title="Recent POS & Sales Orders"
          orders={orders}
          loading={loading}
          onStatusChange={handleStatusChange}
        />
      </div>
    );
  }

  // --- Orders / Returns ---
  if (section === "orders" || section === "returns") {
    const titleMap = {
      orders: "Sales & Orders (সকল অর্ডার)",
      returns: "Order Returns (রিটার্ন তালিকা)",
    };
    return (
      <OrdersTable
        title={titleMap[section]}
        orders={orders}
        loading={loading}
        onStatusChange={handleStatusChange}
      />
    );
  }

  // --- Quotations ---
  if (section === "quotations") {
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
            <FileText className="w-5 h-5 text-purple-600" />
            <span>Create New Quotation (নতুন কোটেশন)</span>
          </h3>
          <form
            onSubmit={handleCreateQuotation}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <Input
              required
              placeholder="Customer / Garage Name"
              value={quoteForm.customerName}
              onChange={(e) =>
                setQuoteForm((q) => ({ ...q, customerName: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              placeholder="Phone Number"
              value={quoteForm.customerPhone}
              onChange={(e) =>
                setQuoteForm((q) => ({ ...q, customerPhone: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              required
              placeholder="Items Summary"
              value={quoteForm.itemsSummary}
              onChange={(e) =>
                setQuoteForm((q) => ({ ...q, itemsSummary: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <div className="flex gap-2">
              <Input
                required
                type="number"
                min={0}
                placeholder="Amount ৳"
                value={quoteForm.totalAmount}
                onChange={(e) =>
                  setQuoteForm((q) => ({ ...q, totalAmount: e.target.value }))
                }
                className="h-10 rounded-xl"
              />
              <Button
                type="submit"
                className="h-10 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white shrink-0 cursor-pointer"
              >
                Save
              </Button>
            </div>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900">
            Quotations List ({quotations.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Quote No</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Valid Until</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quotations.map((q) => (
                  <tr key={q._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-purple-700">
                      {q.quoteNo}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {q.customerName}
                      </p>
                      <p className="text-xs text-slate-500">{q.customerPhone}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {q.itemsSummary}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {fmtBDT(q.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{q.validUntil}</td>
                    <td className="px-4 py-3">
                      <Badge className="bg-purple-50 text-purple-700 border border-purple-200">
                        {q.status}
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

  // --- Stock Manage ---
  if (section === "stock") {
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
            <Package className="w-5 h-5 text-amber-600" />
            <span>Add Product to Inventory</span>
          </h3>
          <form
            onSubmit={handleCreateProduct}
            className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3"
          >
            <Input
              required
              placeholder="Product Name"
              value={productForm.title}
              onChange={(e) =>
                setProductForm((p) => ({ ...p, title: e.target.value }))
              }
              className="h-10 rounded-xl lg:col-span-2"
            />
            <Input
              placeholder="SKU / Part No"
              value={productForm.sku}
              onChange={(e) =>
                setProductForm((p) => ({ ...p, sku: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              required
              type="number"
              placeholder="Buy Price ৳"
              value={productForm.buyingPrice}
              onChange={(e) =>
                setProductForm((p) => ({ ...p, buyingPrice: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              required
              type="number"
              placeholder="Sell Price ৳"
              value={productForm.sellingPrice}
              onChange={(e) =>
                setProductForm((p) => ({ ...p, sellingPrice: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Button
              type="submit"
              className="h-10 rounded-xl bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
            >
              + Add Stock
            </Button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900">
            Inventory Stock Manager ({products.length} items)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Buy / Sell</th>
                  <th className="px-4 py-3">Valuation</th>
                  <th className="px-4 py-3">Stock Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => {
                  const isLow = p.stock <= p.lowStockThreshold;
                  return (
                    <tr key={p._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{p.title}</p>
                        <p className="text-xs text-slate-500">
                          {p.brand} • {p.category}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {p.sku}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="text-slate-500">
                          ৳{p.buyingPrice}
                        </span>{" "}
                        /{" "}
                        <span className="font-bold text-slate-900">
                          ৳{p.sellingPrice}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-blue-700">
                        {fmtBDT(p.buyingPrice * p.stock)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(p, -1)}
                            className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-100 font-bold cursor-pointer"
                          >
                            −
                          </button>
                          <Badge
                            className={
                              isLow
                                ? "bg-red-50 text-red-700 border border-red-200"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }
                          >
                            {p.stock} {p.unit}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(p, 5)}
                            className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-100 font-bold cursor-pointer"
                          >
                            +5
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // --- Purchases ---
  if (section === "purchases") {
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="text-lg font-bold text-slate-900 mb-4">
            New Purchase / Stock Restock (নতুন ক্রয়)
          </h3>
          <form
            onSubmit={handleCreatePurchase}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3"
          >
            <Input
              required
              placeholder="Supplier Name"
              value={purchaseForm.supplierName}
              onChange={(e) =>
                setPurchaseForm((p) => ({ ...p, supplierName: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <select
              value={purchaseForm.productId}
              onChange={(e) =>
                setPurchaseForm((p) => ({ ...p, productId: e.target.value }))
              }
              className="h-10 rounded-xl border border-input bg-white px-3 text-sm"
            >
              {products.map((prd) => (
                <option key={prd._id} value={prd._id}>
                  {prd.title}
                </option>
              ))}
            </select>
            <Input
              required
              type="number"
              min={1}
              placeholder="Qty"
              value={purchaseForm.quantity}
              onChange={(e) =>
                setPurchaseForm((p) => ({ ...p, quantity: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              required
              type="number"
              min={1}
              placeholder="Unit Cost ৳"
              value={purchaseForm.unitCost}
              onChange={(e) =>
                setPurchaseForm((p) => ({ ...p, unitCost: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Button
              type="submit"
              className="h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
            >
              + Record Purchase
            </Button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900">
            Purchase Invoices ({purchases.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.map((pur) => (
                  <tr key={pur._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-indigo-700">
                      {pur.invoiceNo}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {pur.supplierName}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {pur.productTitle}
                    </td>
                    <td className="px-4 py-3 font-semibold">{pur.quantity}</td>
                    <td className="px-4 py-3 font-bold">
                      {fmtBDT(pur.totalAmount)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-amber-600">
                      {fmtBDT(pur.dueAmount)}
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

  // --- Employees ---
  if (section === "employees") {
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="text-lg font-bold text-slate-900 mb-4">
            Add Employee (নতুন কর্মচারী)
          </h3>
          <form
            onSubmit={handleCreateEmployee}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3"
          >
            <Input
              required
              placeholder="Employee Name"
              value={employeeForm.name}
              onChange={(e) =>
                setEmployeeForm((em) => ({ ...em, name: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              required
              type="email"
              placeholder="Email"
              value={employeeForm.email}
              onChange={(e) =>
                setEmployeeForm((em) => ({ ...em, email: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              required
              placeholder="Phone"
              value={employeeForm.phone}
              onChange={(e) =>
                setEmployeeForm((em) => ({ ...em, phone: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <select
              value={employeeForm.role}
              onChange={(e) =>
                setEmployeeForm((em) => ({
                  ...em,
                  role: e.target.value as AdminEmployee["role"],
                }))
              }
              className="h-10 rounded-xl border border-input bg-white px-3 text-sm"
            >
              <option value="Sales Executive">Sales Executive</option>
              <option value="Branch Manager">Branch Manager</option>
              <option value="Accountant">Accountant</option>
              <option value="Store Keeper">Store Keeper</option>
            </select>
            <Button
              type="submit"
              className="h-10 rounded-xl bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
            >
              + Add Employee
            </Button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900">
            Staff &amp; Employees ({employees.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Salary</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => (
                  <tr key={emp._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {emp.name}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className="bg-teal-50 text-teal-700 border border-teal-200">
                        {emp.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs">
                      {emp.phone} • {emp.email}
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {fmtBDT(emp.salary)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className="bg-emerald-50 text-emerald-700">
                        Active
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

  // --- Branches ---
  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
          <Building2 className="w-5 h-5 text-cyan-600" />
          <span>Add New Branch (নতুন শাখা)</span>
        </h3>
        <form
          onSubmit={handleCreateBranch}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <Input
            required
            placeholder="Branch Name"
            value={branchForm.name}
            onChange={(e) =>
              setBranchForm((b) => ({ ...b, name: e.target.value }))
            }
            className="h-10 rounded-xl"
          />
          <Input
            required
            placeholder="Code (e.g. CTG-04)"
            value={branchForm.code}
            onChange={(e) =>
              setBranchForm((b) => ({ ...b, code: e.target.value }))
            }
            className="h-10 rounded-xl"
          />
          <Input
            placeholder="Address"
            value={branchForm.address}
            onChange={(e) =>
              setBranchForm((b) => ({ ...b, address: e.target.value }))
            }
            className="h-10 rounded-xl"
          />
          <Input
            placeholder="Manager Name"
            value={branchForm.managerName}
            onChange={(e) =>
              setBranchForm((b) => ({ ...b, managerName: e.target.value }))
            }
            className="h-10 rounded-xl"
          />
          <Button
            type="submit"
            className="h-10 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white cursor-pointer"
          >
            + Add Branch
          </Button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {branchList.map((b) => (
          <div
            key={b._id}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs"
          >
            <div className="flex items-center justify-between mb-2">
              <Badge className="bg-cyan-50 text-cyan-700 border border-cyan-200 font-mono">
                {b.code}
              </Badge>
              <span className="text-xs font-semibold text-emerald-600">
                Active
              </span>
            </div>
            <h4 className="font-bold text-slate-900">{b.name}</h4>
            <p className="text-xs text-slate-500 mt-1">{b.address}</p>
            <p className="text-xs text-slate-600 mt-3 pt-3 border-t border-slate-100">
              Manager: <span className="font-semibold">{b.managerName}</span>
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function OrdersTable({
  title,
  orders,
  loading,
  onStatusChange,
}: {
  title: string;
  orders: AdminOrder[];
  loading: boolean;
  onStatusChange: (id: string, status: AdminOrder["status"]) => void;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <h3 className="font-bold text-slate-900">
          {title} ({orders.length})
        </h3>
        {loading ? (
          <span className="text-xs text-slate-400">Loading...</span>
        ) : null}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Invoice</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Channel</th>
              <th className="px-4 py-3">Total / Paid / Due</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-sm text-slate-400"
                >
                  No orders found for this filter.
                </td>
              </tr>
            ) : (
              orders.map((o) => (
                <tr key={o._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-red-600">
                    {o.orderNumber}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">
                      {o.customerName}
                    </p>
                    <p className="text-xs text-slate-500">{o.customerPhone}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge className="capitalize bg-slate-100 text-slate-700">
                      {o.channel}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="font-bold text-slate-900">
                      {fmtBDT(o.totalAmount)}
                    </span>
                    <div className="text-emerald-600">
                      Paid: ৳{o.paidAmount.toLocaleString("en-BD")}
                    </div>
                    {o.dueAmount > 0 ? (
                      <div className="text-amber-600 font-semibold">
                        Due: ৳{o.dueAmount.toLocaleString("en-BD")}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      className={
                        o.status === "COMPLETED"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : o.status === "RETURNED"
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                      }
                    >
                      {o.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {o.status !== "RETURNED" ? (
                      <button
                        type="button"
                        onClick={() => onStatusChange(o._id, "RETURNED")}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Return
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onStatusChange(o._id, "COMPLETED")}
                        className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
                      >
                        Restore
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

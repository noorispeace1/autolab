import { Router } from "express";
import {
  adminLoginHandler,
  adminMeHandler,
  createBranchHandler,
  createCustomerHandler,
  createDealerHandler,
  createEmployeeHandler,
  createOrderHandler,
  createProductHandler,
  createPurchaseHandler,
  createQuotationHandler,
  deleteProductHandler,
  getBranchesHandler,
  getCustomersHandler,
  getDashboard,
  getDealersHandler,
  getEmployeesHandler,
  getOrdersHandler,
  getProductsHandler,
  getPurchasesHandler,
  getQuotationsHandler,
  healthCheck,
  payCustomerHandler,
  payDealerHandler,
  payOrderHandler,
  updateOrderStatusHandler,
  updateProductHandler,
  updateProductImageHandler,
  updateStockHandler,
} from "../modules/core/core.controller";

import {
  createBrandHandler,
  createCategoryHandler,
  createCouponHandler,
  createSupplierHandler,
  createTransferHandler,
  createZoneHandler,
  getBangladeshDivisionsHandler,
  getBrandsHandler,
  getCategoriesHandler,
  getCouponsHandler,
  getReviewsHandler,
  getSuppliersHandler,
  getTransfersHandler,
  getZonesHandler,
  resolveZoneHandler,
  toggleCouponHandler,
  updateReviewStatusHandler,
} from "../modules/catalog/catalog.controller";

import {
  bulkProductOverrideHandler,
  createDealerOrderHandler,
  createManagedDealerHandler,
  createSettlementHandler,
  deleteDealerOrderHandler,
  deleteManagedDealerHandler,
  deleteTierSettingHandler,
  getDealerOrdersHandler,
  getDealerSettingsHandler,
  getDealershipOverviewHandler,
  saveProductOverrideHandler,
  transferSoHandler,
  updateDealerOrderCollectionHandler,
  updateDealerOrderStatusHandler,
  updateGeneralPolicyHandler,
  updateManagedDealerHandler,
  updateSettlementStatusHandler,
  updateTierSettingsHandler,
  upsertTierSettingHandler,
} from "../modules/dealership/dealership.controller";

import {
  createCustomerReturnHandler,
  createSupplierReturnHandler,
  deleteCustomerReturnHandler,
  deleteSupplierReturnHandler,
  getReturnsOverviewHandler,
  updateCustomerReturnHandler,
  updateSupplierReturnHandler,
} from "../modules/returns/returns.controller";

import {
  applyInvestorHandler,
  deleteInvestorHandler,
  getInvestorByIdHandler,
  listInvestorsHandler,
  updateInvestorStatusHandler,
} from "../modules/investors/investor.controller";
import { requireAdmin } from "../../middleware/requireAdmin";
import {
  createNotificationHandler,
  deleteNotificationHandler,
  getNotificationsHandler,
  markAllReadHandler,
  markNotificationReadHandler,
} from "../modules/notifications/notification.controller";

export const apiRouter = Router();

apiRouter.get("/health", healthCheck);
apiRouter.post("/auth/admin/login", adminLoginHandler);
apiRouter.get("/auth/admin/me", adminMeHandler);
apiRouter.get("/dashboard/overview", getDashboard);

apiRouter.get("/orders", getOrdersHandler);
apiRouter.post("/orders", createOrderHandler);
apiRouter.patch("/orders/:id/status", updateOrderStatusHandler);
apiRouter.post("/orders/:id/payment", payOrderHandler);

apiRouter.get("/quotations", getQuotationsHandler);
apiRouter.post("/quotations", createQuotationHandler);

apiRouter.get("/dealers", getDealersHandler);
apiRouter.post("/dealers", createDealerHandler);
apiRouter.post("/dealers/:id/payment", payDealerHandler);

apiRouter.get("/customers", getCustomersHandler);
apiRouter.post("/customers", createCustomerHandler);
apiRouter.post("/customers/:id/payment", payCustomerHandler);

apiRouter.get("/products", getProductsHandler);
apiRouter.post("/products", createProductHandler);
apiRouter.patch("/products/:id", updateProductHandler);
apiRouter.delete("/products/:id", deleteProductHandler);
apiRouter.patch("/products/:id/stock", updateStockHandler);
apiRouter.patch("/products/:id/image", updateProductImageHandler);

apiRouter.get("/purchases", getPurchasesHandler);
apiRouter.post("/purchases", createPurchaseHandler);

apiRouter.get("/branches", getBranchesHandler);
apiRouter.post("/branches", createBranchHandler);

apiRouter.get("/employees", getEmployeesHandler);
apiRouter.post("/employees", createEmployeeHandler);

// Product, Stock, Supplier & Zone Management
apiRouter.get("/categories", getCategoriesHandler);
apiRouter.post("/categories", createCategoryHandler);

apiRouter.get("/brands", getBrandsHandler);
apiRouter.post("/brands", createBrandHandler);

apiRouter.get("/coupons", getCouponsHandler);
apiRouter.post("/coupons", createCouponHandler);
apiRouter.patch("/coupons/:id/toggle", toggleCouponHandler);

apiRouter.get("/reviews", getReviewsHandler);
apiRouter.patch("/reviews/:id/status", updateReviewStatusHandler);

apiRouter.get("/stock-transfers", getTransfersHandler);
apiRouter.post("/stock-transfers", createTransferHandler);

apiRouter.get("/suppliers", getSuppliersHandler);
apiRouter.post("/suppliers", createSupplierHandler);

apiRouter.get("/zones", getZonesHandler);
apiRouter.get("/zones/divisions", getBangladeshDivisionsHandler);
apiRouter.get("/zones/resolve", resolveZoneHandler);
apiRouter.post("/zones", createZoneHandler);

// Dealership Management (Dealers, Settlements, SO Transfers, Tier Settings)
apiRouter.get("/dealership/overview", getDealershipOverviewHandler);
apiRouter.post("/dealership/dealers", createManagedDealerHandler);
apiRouter.patch("/dealership/dealers/:id", updateManagedDealerHandler);
apiRouter.delete("/dealership/dealers/:id", deleteManagedDealerHandler);
apiRouter.post("/dealership/so-transfer", transferSoHandler);
apiRouter.post("/dealership/settlements", createSettlementHandler);
apiRouter.patch("/dealership/settlements/:id/status", updateSettlementStatusHandler);
apiRouter.put("/dealership/tier-settings", updateTierSettingsHandler);

// Dealer & SO Wholesale Orders
apiRouter.get("/dealership/orders", getDealerOrdersHandler);
apiRouter.post("/dealership/orders", createDealerOrderHandler);
apiRouter.patch("/dealership/orders/:id/status", updateDealerOrderStatusHandler);
apiRouter.patch(
  "/dealership/orders/:id/collection",
  updateDealerOrderCollectionHandler
);
apiRouter.delete("/dealership/orders/:id", deleteDealerOrderHandler);

// Dealer Settings & Commission
apiRouter.get("/dealership/settings", getDealerSettingsHandler);
apiRouter.post("/dealership/settings/tiers", upsertTierSettingHandler);
apiRouter.delete("/dealership/settings/tiers/:tier", deleteTierSettingHandler);
apiRouter.put(
  "/dealership/settings/product-overrides/:productId",
  saveProductOverrideHandler
);
apiRouter.post(
  "/dealership/settings/product-overrides/bulk",
  bulkProductOverrideHandler
);
apiRouter.put("/dealership/settings/policy", updateGeneralPolicyHandler);

// Order Returns & RMA / Supplier Returns & Stock Adjustments
apiRouter.get("/returns/overview", getReturnsOverviewHandler);
apiRouter.post("/returns/customer", createCustomerReturnHandler);
apiRouter.patch("/returns/customer/:id", updateCustomerReturnHandler);
apiRouter.delete("/returns/customer/:id", deleteCustomerReturnHandler);
apiRouter.post("/returns/supplier", createSupplierReturnHandler);
apiRouter.patch("/returns/supplier/:id", updateSupplierReturnHandler);
apiRouter.delete("/returns/supplier/:id", deleteSupplierReturnHandler);

// Investor Applications (Public apply, Admin JWT required for list/view/approve/ban/delete)
apiRouter.post("/investors/apply", applyInvestorHandler);
apiRouter.get("/investors", requireAdmin, listInvestorsHandler);
apiRouter.get("/investors/:id", requireAdmin, getInvestorByIdHandler);
apiRouter.patch("/investors/:id/status", requireAdmin, updateInvestorStatusHandler);
apiRouter.delete("/investors/:id", requireAdmin, deleteInvestorHandler);

// Real-time Per-User & Role-Based Notifications
apiRouter.get("/notifications", getNotificationsHandler);
apiRouter.post("/notifications", createNotificationHandler);
apiRouter.patch("/notifications/read-all", markAllReadHandler);
apiRouter.patch("/notifications/:id/read", markNotificationReadHandler);
apiRouter.delete("/notifications/:id", deleteNotificationHandler);

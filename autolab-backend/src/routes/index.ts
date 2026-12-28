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
  payDealerHandler,
  updateOrderStatusHandler,
  updateStockHandler,
} from "../controllers/api.controller";

export const apiRouter = Router();

apiRouter.get("/health", healthCheck);
apiRouter.post("/auth/admin/login", adminLoginHandler);
apiRouter.get("/auth/admin/me", adminMeHandler);
apiRouter.get("/dashboard/overview", getDashboard);

apiRouter.get("/orders", getOrdersHandler);
apiRouter.post("/orders", createOrderHandler);
apiRouter.patch("/orders/:id/status", updateOrderStatusHandler);

apiRouter.get("/quotations", getQuotationsHandler);
apiRouter.post("/quotations", createQuotationHandler);

apiRouter.get("/dealers", getDealersHandler);
apiRouter.post("/dealers", createDealerHandler);
apiRouter.post("/dealers/:id/payment", payDealerHandler);

apiRouter.get("/customers", getCustomersHandler);
apiRouter.post("/customers", createCustomerHandler);

apiRouter.get("/products", getProductsHandler);
apiRouter.post("/products", createProductHandler);
apiRouter.patch("/products/:id/stock", updateStockHandler);

apiRouter.get("/purchases", getPurchasesHandler);
apiRouter.post("/purchases", createPurchaseHandler);

apiRouter.get("/branches", getBranchesHandler);
apiRouter.post("/branches", createBranchHandler);

apiRouter.get("/employees", getEmployeesHandler);
apiRouter.post("/employees", createEmployeeHandler);

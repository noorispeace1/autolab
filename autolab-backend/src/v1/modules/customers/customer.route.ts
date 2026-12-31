import { Router } from "express";
import { requireAdmin } from "../../../middleware/requireAdmin";
import { customerController } from "./customer.controller";

export const customerRouter = Router();

customerRouter.get("/", customerController.getAllCustomers);
customerRouter.get("/:id", customerController.getCustomerById);
customerRouter.post("/", requireAdmin, customerController.createCustomer);
customerRouter.patch("/:id", requireAdmin, customerController.updateCustomer);
customerRouter.delete("/:id", requireAdmin, customerController.deleteCustomer);

import { Router } from "express";
import { requireAdmin } from "../../../middleware/requireAdmin";
import { productController } from "./product.controller";

export const productRouter = Router();

productRouter.get("/", productController.getAllProducts);
productRouter.get("/:id", productController.getProductById);
productRouter.post("/", requireAdmin, productController.createProduct);
productRouter.patch("/:id", requireAdmin, productController.updateProduct);
productRouter.delete("/:id", requireAdmin, productController.deleteProduct);

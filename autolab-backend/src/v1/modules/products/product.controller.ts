import type { NextFunction, Request, Response } from "express";
import { productService } from "./product.service";
import {
  createProductSchema,
  productIdParamSchema,
  productQuerySchema,
  updateProductSchema,
} from "./product.validation";

async function createProduct(req: Request, res: Response, next: NextFunction) {
  try {
    const payload = createProductSchema.parse(req.body);
    const data = await productService.createProduct(payload);
    res.status(201).json({
      ok: true,
      message: "Product created successfully",
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function getAllProducts(req: Request, res: Response, next: NextFunction) {
  try {
    const query = productQuerySchema.parse(req.query);
    const result = await productService.getAllProducts(query);
    res.status(200).json({
      ok: true,
      data: result.items,
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
}

async function getProductById(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = productIdParamSchema.parse(req.params);
    const data = await productService.getProductById(id);
    res.status(200).json({
      ok: true,
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function updateProduct(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = productIdParamSchema.parse(req.params);
    const payload = updateProductSchema.parse(req.body);
    const data = await productService.updateProduct(id, payload);
    res.status(200).json({
      ok: true,
      message: "Product updated successfully",
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteProduct(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = productIdParamSchema.parse(req.params);
    const data = await productService.deleteProduct(id);
    res.status(200).json({
      ok: true,
      message: "Product deleted successfully",
      data,
    });
  } catch (err) {
    next(err);
  }
}

export const productController = {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};

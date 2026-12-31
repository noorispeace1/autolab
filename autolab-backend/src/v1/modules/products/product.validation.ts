import { z } from "zod";

const VALID_IMAGE_PREFIX =
  /^(https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i;

const imageSchema = z
  .string()
  .trim()
  .max(3_500_000, "Image payload is too large")
  .refine(
    (val) => val === "" || VALID_IMAGE_PREFIX.test(val),
    "Image must be a valid HTTP(S) URL or base64 image data URI"
  );

export const productStatusSchema = z.enum(["ACTIVE", "INACTIVE"]);

export const productIdParamSchema = z.object({
  id: z.string().trim().min(1, "Product ID is required"),
});

export const createProductSchema = z.object({
  title: z.string().trim().min(1, "Product title is required").max(200),
  sku: z.string().trim().min(1, "SKU / Part No is required").max(100),
  brand: z.string().trim().max(100).optional(),
  category: z.string().trim().max(120).optional(),
  buyingPrice: z.coerce.number().min(0, "Buying price cannot be negative"),
  sellingPrice: z.coerce.number().min(0, "Selling price cannot be negative"),
  stock: z.coerce.number().int().min(0, "Stock cannot be negative").optional(),
  lowStockThreshold: z.coerce.number().int().min(0).optional(),
  branchId: z.string().trim().min(1, "Branch ID is required"),
  unit: z.string().trim().max(40).optional(),
  image: imageSchema.optional(),
  status: productStatusSchema.optional(),
});

export const updateProductSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    sku: z.string().trim().min(1).max(100).optional(),
    brand: z.string().trim().max(100).optional(),
    category: z.string().trim().max(120).optional(),
    buyingPrice: z.coerce.number().min(0).optional(),
    sellingPrice: z.coerce.number().min(0).optional(),
    stock: z.coerce.number().int().min(0).optional(),
    lowStockThreshold: z.coerce.number().int().min(0).optional(),
    branchId: z.string().trim().min(1).optional(),
    unit: z.string().trim().max(40).optional(),
    image: imageSchema.optional(),
    status: productStatusSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const productQuerySchema = z.object({
  branchId: z.string().trim().optional(),
  category: z.string().trim().optional(),
  brand: z.string().trim().optional(),
  status: productStatusSchema.optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

import type { Prisma } from "@prisma/client";
import { prisma } from "../../../config/database";
import type {
  CreateProductDTO,
  IProduct,
  PaginatedProductsResponse,
  ProductListQuery,
  UpdateProductDTO,
} from "./product.interface";

class AppHttpError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function toNumber(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return typeof value === "number" ? value : Number(value);
}

function mapProduct(row: {
  id: string;
  title: string;
  sku: string;
  brand: string;
  category: string;
  buyingPrice: Prisma.Decimal;
  sellingPrice: Prisma.Decimal;
  stock: number;
  lowStockThreshold: number;
  branchId: string;
  unit: string;
  image: string;
  status: "ACTIVE" | "INACTIVE";
  createdAt: Date;
  updatedAt: Date;
}): IProduct {
  return {
    id: row.id,
    title: row.title,
    sku: row.sku,
    brand: row.brand,
    category: row.category,
    buyingPrice: toNumber(row.buyingPrice),
    sellingPrice: toNumber(row.sellingPrice),
    stock: row.stock,
    lowStockThreshold: row.lowStockThreshold,
    branchId: row.branchId,
    unit: row.unit,
    image: row.image || "",
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function createProduct(payload: CreateProductDTO): Promise<IProduct> {
  const normalizedSku = payload.sku.trim().toUpperCase();

  const existing = await prisma.product.findUnique({
    where: { sku: normalizedSku },
    select: { id: true },
  });
  if (existing) {
    throw new AppHttpError(
      409,
      "DUPLICATE_SKU",
      `A product with SKU "${normalizedSku}" already exists.`
    );
  }

  const created = await prisma.product.create({
    data: {
      title: payload.title.trim(),
      sku: normalizedSku,
      brand: payload.brand?.trim() || "AUTOLAB",
      category: payload.category?.trim() || "Spare Parts",
      buyingPrice: payload.buyingPrice,
      sellingPrice: payload.sellingPrice,
      stock: payload.stock ?? 0,
      lowStockThreshold: payload.lowStockThreshold ?? 5,
      branchId: payload.branchId,
      unit: payload.unit?.trim() || "Pcs",
      image: payload.image?.trim() || "",
      status: payload.status ?? "ACTIVE",
    },
  });

  return mapProduct(created);
}

async function getAllProducts(
  query: ProductListQuery
): Promise<PaginatedProductsResponse> {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const skip = (page - 1) * limit;

  const where: Prisma.ProductWhereInput = {
    ...(query.branchId && query.branchId !== "all"
      ? { branchId: query.branchId }
      : {}),
    ...(query.category ? { category: query.category } : {}),
    ...(query.brand ? { brand: query.brand } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: "insensitive" } },
            { sku: { contains: query.search, mode: "insensitive" } },
            { brand: { contains: query.search, mode: "insensitive" } },
            { category: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items: rows.map(mapProduct),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function getProductById(id: string): Promise<IProduct> {
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) {
    throw new AppHttpError(404, "PRODUCT_NOT_FOUND", "Product not found.");
  }
  return mapProduct(product);
}

async function updateProduct(
  id: string,
  payload: UpdateProductDTO
): Promise<IProduct> {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new AppHttpError(404, "PRODUCT_NOT_FOUND", "Product not found.");
  }

  const nextSku = payload.sku?.trim().toUpperCase();
  if (nextSku && nextSku !== existing.sku) {
    const duplicate = await prisma.product.findUnique({
      where: { sku: nextSku },
      select: { id: true },
    });
    if (duplicate) {
      throw new AppHttpError(
        409,
        "DUPLICATE_SKU",
        `A product with SKU "${nextSku}" already exists.`
      );
    }
  }

  const updated = await prisma.product.update({
    where: { id },
    data: {
      ...(payload.title !== undefined ? { title: payload.title.trim() } : {}),
      ...(nextSku !== undefined ? { sku: nextSku } : {}),
      ...(payload.brand !== undefined
        ? { brand: payload.brand.trim() || "AUTOLAB" }
        : {}),
      ...(payload.category !== undefined
        ? { category: payload.category.trim() || "Spare Parts" }
        : {}),
      ...(payload.buyingPrice !== undefined
        ? { buyingPrice: payload.buyingPrice }
        : {}),
      ...(payload.sellingPrice !== undefined
        ? { sellingPrice: payload.sellingPrice }
        : {}),
      ...(payload.stock !== undefined ? { stock: payload.stock } : {}),
      ...(payload.lowStockThreshold !== undefined
        ? { lowStockThreshold: payload.lowStockThreshold }
        : {}),
      ...(payload.branchId !== undefined ? { branchId: payload.branchId } : {}),
      ...(payload.unit !== undefined
        ? { unit: payload.unit.trim() || "Pcs" }
        : {}),
      ...(payload.image !== undefined ? { image: payload.image.trim() } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
    },
  });

  return mapProduct(updated);
}

async function deleteProduct(id: string): Promise<{ deleted: true; id: string }> {
  const existing = await prisma.product.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      _count: {
        select: {
          orderItems: true,
          quotationItems: true,
          purchases: true,
          stockMovements: true,
        },
      },
    },
  });

  if (!existing) {
    throw new AppHttpError(404, "PRODUCT_NOT_FOUND", "Product not found.");
  }

  const refs = existing._count;
  const totalRefs =
    refs.orderItems +
    refs.quotationItems +
    refs.purchases +
    refs.stockMovements;

  if (totalRefs > 0) {
    throw new AppHttpError(
      409,
      "PRODUCT_IN_USE",
      `"${existing.title}" cannot be deleted because it is linked to existing orders, quotations, purchases, or stock movements. Set its status to INACTIVE instead.`
    );
  }

  await prisma.product.delete({ where: { id } });
  return { deleted: true, id };
}

export const productService = {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};

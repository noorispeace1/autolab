export type ProductStatus = "ACTIVE" | "INACTIVE";

export interface IProduct {
  id: string;
  title: string;
  sku: string;
  brand: string;
  category: string;
  buyingPrice: number;
  sellingPrice: number;
  stock: number;
  lowStockThreshold: number;
  branchId: string;
  unit: string;
  image: string;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductDTO {
  title: string;
  sku: string;
  brand?: string;
  category?: string;
  buyingPrice: number;
  sellingPrice: number;
  stock?: number;
  lowStockThreshold?: number;
  branchId: string;
  unit?: string;
  image?: string;
  status?: ProductStatus;
}

export interface UpdateProductDTO {
  title?: string;
  sku?: string;
  brand?: string;
  category?: string;
  buyingPrice?: number;
  sellingPrice?: number;
  stock?: number;
  lowStockThreshold?: number;
  branchId?: string;
  unit?: string;
  image?: string;
  status?: ProductStatus;
}

export interface ProductListQuery {
  branchId?: string;
  category?: string;
  brand?: string;
  status?: ProductStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedProductsResponse {
  items: IProduct[];
  meta: PaginationMeta;
}

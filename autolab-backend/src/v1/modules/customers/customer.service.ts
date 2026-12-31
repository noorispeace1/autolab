import type { Prisma } from "@prisma/client";
import { prisma } from "../../../config/database";
import { AppError } from "../../errors/AppError";
import { toNumber } from "../../utils/number";
import type {
  CreateCustomerDTO,
  CustomerListQuery,
  ICustomer,
  UpdateCustomerDTO,
} from "./customer.interface";

function mapCustomer(row: {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  type: "apps" | "website" | "wholesale" | "retail";
  totalOrders: number;
  totalSpent: Prisma.Decimal;
  dueAmount: Prisma.Decimal;
  createdAt: Date;
  updatedAt: Date;
}): ICustomer {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    address: row.address,
    type: row.type,
    totalOrders: row.totalOrders,
    totalSpent: toNumber(row.totalSpent),
    dueAmount: toNumber(row.dueAmount),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function createCustomer(payload: CreateCustomerDTO): Promise<ICustomer> {
  const created = await prisma.customer.create({
    data: {
      name: payload.name.trim(),
      email: payload.email?.trim() || "",
      phone: payload.phone.trim(),
      address: payload.address?.trim() || "",
      type: payload.type ?? "retail",
      dueAmount: payload.dueAmount ?? 0,
    },
  });
  return mapCustomer(created);
}

async function getAllCustomers(query: CustomerListQuery) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const skip = (page - 1) * limit;

  const where: Prisma.CustomerWhereInput = {
    ...(query.type ? { type: query.type } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { phone: { contains: query.search, mode: "insensitive" } },
            { email: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
    }),
    prisma.customer.count({ where }),
  ]);

  return {
    items: rows.map(mapCustomer),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

async function getCustomerById(id: string): Promise<ICustomer> {
  const row = await prisma.customer.findUnique({ where: { id } });
  if (!row) throw new AppError(404, "CUSTOMER_NOT_FOUND", "Customer not found.");
  return mapCustomer(row);
}

async function updateCustomer(
  id: string,
  payload: UpdateCustomerDTO
): Promise<ICustomer> {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "CUSTOMER_NOT_FOUND", "Customer not found.");

  const updated = await prisma.customer.update({
    where: { id },
    data: {
      ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
      ...(payload.email !== undefined ? { email: payload.email.trim() } : {}),
      ...(payload.phone !== undefined ? { phone: payload.phone.trim() } : {}),
      ...(payload.address !== undefined ? { address: payload.address.trim() } : {}),
      ...(payload.type !== undefined ? { type: payload.type } : {}),
      ...(payload.dueAmount !== undefined ? { dueAmount: payload.dueAmount } : {}),
    },
  });
  return mapCustomer(updated);
}

async function deleteCustomer(id: string): Promise<{ deleted: true; id: string }> {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "CUSTOMER_NOT_FOUND", "Customer not found.");
  await prisma.customer.delete({ where: { id } });
  return { deleted: true, id };
}

export const customerService = {
  createCustomer,
  getAllCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
};

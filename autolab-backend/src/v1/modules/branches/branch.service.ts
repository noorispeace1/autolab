import { prisma } from "../../../config/database";
import { AppError } from "../../errors/AppError";
import type {
  CreateBranchDTO,
  IBranch,
  UpdateBranchDTO,
} from "./branch.interface";

function mapBranch(row: {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  managerName: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): IBranch {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    address: row.address,
    phone: row.phone,
    managerName: row.managerName,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function createBranch(payload: CreateBranchDTO): Promise<IBranch> {
  const code = payload.code.trim().toUpperCase();
  const existing = await prisma.branch.findUnique({ where: { code } });
  if (existing) {
    throw new AppError(409, "DUPLICATE_CODE", `Branch code "${code}" already exists.`);
  }
  const created = await prisma.branch.create({
    data: {
      name: payload.name.trim(),
      code,
      address: payload.address?.trim() || "",
      phone: payload.phone?.trim() || "",
      managerName: payload.managerName?.trim() || "",
      isActive: payload.isActive ?? true,
    },
  });
  return mapBranch(created);
}

async function getAllBranches(): Promise<IBranch[]> {
  const rows = await prisma.branch.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map(mapBranch);
}

async function getBranchById(id: string): Promise<IBranch> {
  const row = await prisma.branch.findUnique({ where: { id } });
  if (!row) throw new AppError(404, "BRANCH_NOT_FOUND", "Branch not found.");
  return mapBranch(row);
}

async function updateBranch(
  id: string,
  payload: UpdateBranchDTO
): Promise<IBranch> {
  const existing = await prisma.branch.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "BRANCH_NOT_FOUND", "Branch not found.");

  const nextCode = payload.code?.trim().toUpperCase();
  if (nextCode && nextCode !== existing.code) {
    const dup = await prisma.branch.findUnique({ where: { code: nextCode } });
    if (dup) {
      throw new AppError(409, "DUPLICATE_CODE", `Branch code "${nextCode}" already exists.`);
    }
  }

  const updated = await prisma.branch.update({
    where: { id },
    data: {
      ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
      ...(nextCode !== undefined ? { code: nextCode } : {}),
      ...(payload.address !== undefined ? { address: payload.address.trim() } : {}),
      ...(payload.phone !== undefined ? { phone: payload.phone.trim() } : {}),
      ...(payload.managerName !== undefined
        ? { managerName: payload.managerName.trim() }
        : {}),
      ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
    },
  });
  return mapBranch(updated);
}

async function deleteBranch(id: string): Promise<{ deleted: true; id: string }> {
  const existing = await prisma.branch.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      _count: {
        select: { products: true, orders: true, purchases: true, employees: true },
      },
    },
  });
  if (!existing) throw new AppError(404, "BRANCH_NOT_FOUND", "Branch not found.");

  const c = existing._count;
  if (c.products + c.orders + c.purchases + c.employees > 0) {
    throw new AppError(
      409,
      "BRANCH_IN_USE",
      `"${existing.name}" cannot be deleted because it has linked products, orders, purchases, or employees.`
    );
  }
  await prisma.branch.delete({ where: { id } });
  return { deleted: true, id };
}

export const branchService = {
  createBranch,
  getAllBranches,
  getBranchById,
  updateBranch,
  deleteBranch,
};

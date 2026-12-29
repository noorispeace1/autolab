import { EmployeeRole, ZoneType } from "@prisma/client";
import { prisma } from "../config/database";
import { BANGLADESH_DIVISION_ZONES } from "../constants/bangladeshDivisions";
import {
  INITIAL_BRANCHES,
  INITIAL_CUSTOMERS,
  INITIAL_DEALERS,
  INITIAL_EMPLOYEES,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_PURCHASES,
  INITIAL_QUOTATIONS,
  type SeedEmployee,
} from "./seedData";

const ROLE_TO_PRISMA: Record<SeedEmployee["role"], EmployeeRole> = {
  "Super Admin": EmployeeRole.SUPER_ADMIN,
  "Branch Manager": EmployeeRole.BRANCH_MANAGER,
  "Sales Executive": EmployeeRole.SALES_EXECUTIVE,
  Accountant: EmployeeRole.ACCOUNTANT,
  "Store Keeper": EmployeeRole.STORE_KEEPER,
};

export async function seedBangladeshDivisions(): Promise<number> {
  let count = 0;
  for (const div of BANGLADESH_DIVISION_ZONES) {
    await prisma.zone.upsert({
      where: { code: div.code },
      create: {
        name: div.name,
        bnName: div.bnName,
        code: div.code,
        districts: div.districts,
        aliases: [...div.aliases],
        deliveryCharge: div.deliveryCharge,
        type: ZoneType.DIVISION,
        isDefault: div.isDefault,
        isActive: div.isActive,
      },
      update: {
        name: div.name,
        bnName: div.bnName,
        districts: div.districts,
        aliases: [...div.aliases],
        type: ZoneType.DIVISION,
        isDefault: div.isDefault,
      },
    });
    count += 1;
  }
  return count;
}

export async function seedDatabaseIfEmpty(): Promise<void> {
  try {
    // Always ensure the 8 official Bangladesh divisions exist (idempotent upsert)
    const seededDivisions = await seedBangladeshDivisions();
    console.log(
      `[Seed] Synced ${seededDivisions} Bangladesh division zones in PostgreSQL.`
    );

    const branchCount = await prisma.branch.count();
    if (branchCount > 0) return;

    const branchIdMap = new Map<string, string>();
    for (const b of INITIAL_BRANCHES) {
      const created = await prisma.branch.create({
        data: {
          name: b.name,
          code: b.code,
          address: b.address,
          phone: b.phone,
          managerName: b.managerName,
          isActive: b.isActive,
        },
      });
      branchIdMap.set(b._id, created.id);
    }

    const defaultBranchId =
      branchIdMap.get("branch-jashore") ||
      Array.from(branchIdMap.values())[0];

    const productIdMap = new Map<string, string>();
    for (const p of INITIAL_PRODUCTS) {
      const created = await prisma.product.create({
        data: {
          title: p.title,
          sku: p.sku,
          brand: p.brand,
          category: p.category,
          buyingPrice: p.buyingPrice,
          sellingPrice: p.sellingPrice,
          stock: p.stock,
          lowStockThreshold: p.lowStockThreshold,
          branchId: branchIdMap.get(p.branchId) || defaultBranchId,
          unit: p.unit,
          status: p.status,
        },
      });
      productIdMap.set(p._id, created.id);
    }

    const customerByPhone = new Map<string, string>();
    for (const c of INITIAL_CUSTOMERS) {
      const created = await prisma.customer.create({
        data: {
          name: c.name,
          email: c.email,
          phone: c.phone,
          address: c.address,
          type: c.type,
          totalOrders: c.totalOrders,
          totalSpent: c.totalSpent,
          dueAmount: c.dueAmount,
        },
      });
      if (c.phone) customerByPhone.set(c.phone, created.id);
    }

    const dealerByPhone = new Map<string, string>();
    for (const d of INITIAL_DEALERS) {
      const created = await prisma.dealer.create({
        data: {
          name: d.name,
          shopName: d.shopName,
          phone: d.phone,
          address: d.address,
          district: d.district,
          creditLimit: d.creditLimit,
          dueBalance: d.dueBalance,
          totalPurchases: d.totalPurchases,
          totalOrders: d.totalOrders,
          discountPercent: d.discountPercent,
          isActive: d.isActive,
        },
      });
      if (d.phone) dealerByPhone.set(d.phone, created.id);
    }

    for (const o of INITIAL_ORDERS) {
      await prisma.order.create({
        data: {
          orderNumber: o.orderNumber,
          branchId: branchIdMap.get(o.branchId) || defaultBranchId,
          customerId: customerByPhone.get(o.customerPhone) || null,
          dealerId: dealerByPhone.get(o.customerPhone) || null,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          channel: o.channel,
          paymentMethod: o.paymentMethod,
          subtotal: o.subtotal,
          discount: o.discount,
          totalAmount: o.totalAmount,
          paidAmount: o.paidAmount,
          dueAmount: o.dueAmount,
          profit: o.profit,
          status: o.status,
          createdAt: new Date(o.createdAt),
          items: {
            create: o.items.map((item) => ({
              productId: productIdMap.get(item.productId) || null,
              title: item.title,
              qty: item.qty,
              unitPrice: item.unitPrice,
              buyingPrice: item.buyingPrice,
              total: item.total,
            })),
          },
        },
      });
    }

    for (const pur of INITIAL_PURCHASES) {
      await prisma.purchase.create({
        data: {
          invoiceNo: pur.invoiceNo,
          branchId: branchIdMap.get(pur.branchId) || defaultBranchId,
          supplierName: pur.supplierName,
          supplierPhone: pur.supplierPhone,
          productId: pur.productId ? productIdMap.get(pur.productId) || null : null,
          productTitle: pur.productTitle || "",
          quantity: pur.quantity,
          unitCost: pur.unitCost,
          totalAmount: pur.totalAmount,
          paidAmount: pur.paidAmount,
          dueAmount: pur.dueAmount,
          status: pur.status,
          createdAt: new Date(pur.createdAt),
        },
      });
    }

    for (const q of INITIAL_QUOTATIONS) {
      await prisma.quotation.create({
        data: {
          quoteNo: q.quoteNo,
          branchId: branchIdMap.get(q.branchId) || defaultBranchId,
          customerId: customerByPhone.get(q.customerPhone) || null,
          dealerId: dealerByPhone.get(q.customerPhone) || null,
          customerName: q.customerName,
          customerPhone: q.customerPhone,
          itemsSummary: q.itemsSummary,
          totalAmount: q.totalAmount,
          validUntil: new Date(q.validUntil),
          status: q.status,
          createdAt: new Date(q.createdAt),
        },
      });
    }

    await prisma.employee.createMany({
      data: INITIAL_EMPLOYEES.map(({ _id: _, role, branchId, ...rest }) => ({
        ...rest,
        role: ROLE_TO_PRISMA[role],
        branchId: branchIdMap.get(branchId) || defaultBranchId,
      })),
    });

    console.log("[Seed] Initial AutoLab data seeded into PostgreSQL via Prisma.");
  } catch (error) {
    console.warn(
      `[Seed] Skipped auto-seed (${(error as Error).message}). Run "npm run db:push && npm run seed" after configuring DATABASE_URL.`
    );
  }
}

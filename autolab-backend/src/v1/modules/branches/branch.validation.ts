import { z } from "zod";

export const branchIdParamSchema = z.object({
  id: z.string().trim().min(1, "Branch ID is required"),
});

export const createBranchSchema = z.object({
  name: z.string().trim().min(1, "Branch name is required").max(150),
  code: z.string().trim().min(1, "Branch code is required").max(40),
  address: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(40).optional(),
  managerName: z.string().trim().max(120).optional(),
  isActive: z.boolean().optional(),
});

export const updateBranchSchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    code: z.string().trim().min(1).max(40).optional(),
    address: z.string().trim().max(300).optional(),
    phone: z.string().trim().max(40).optional(),
    managerName: z.string().trim().max(120).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

import { z } from "zod";

export const customerTypeSchema = z.enum(["apps", "website", "wholesale", "retail"]);

export const customerIdParamSchema = z.object({
  id: z.string().trim().min(1, "Customer ID is required"),
});

export const createCustomerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required").max(150),
  email: z.string().trim().email("Invalid email").or(z.literal("")).optional(),
  phone: z.string().trim().min(1, "Phone number is required").max(40),
  address: z.string().trim().max(300).optional(),
  type: customerTypeSchema.optional(),
  dueAmount: z.coerce.number().min(0).optional(),
});

export const updateCustomerSchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    email: z.string().trim().email("Invalid email").or(z.literal("")).optional(),
    phone: z.string().trim().min(1).max(40).optional(),
    address: z.string().trim().max(300).optional(),
    type: customerTypeSchema.optional(),
    dueAmount: z.coerce.number().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const customerQuerySchema = z.object({
  type: customerTypeSchema.optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

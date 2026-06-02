import { z } from "zod";

export const createLeadSchema = z.object({
  name: z.string().min(2, "Owner name is required"),
  shopName: z.string().min(2, "Shop name is required"),
  phone: z.string().min(7, "Phone number is required"),
  email: z.string().trim().email("Valid email is required"),
  planId: z.string().min(1, "Plan is required"),
});

export const updateLeadSchema = z.object({
  name: z.string().min(2).optional(),
  shopName: z.string().min(2).optional(),
  phone: z.string().min(7).optional(),
  status: z.enum(["pending", "invited", "converted", "rejected"]).optional(),
});

export const leadParamsSchema = z.object({
  leadId: z.string().uuid("Invalid lead ID"),
});

export const leadQuerySchema = z.object({
  status: z.enum(["pending", "invited", "converted", "rejected"]).optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const confirmLeadSchema = z.object({
  finalPlanId: z.string().min(1, "Plan is required"),
  finalAmount: z.number().min(0, "Amount must be 0 or more"),
  billingInterval: z.enum(["monthly", "yearly", "lifetime"]),
  negotiationNote: z.string().max(500).optional(),
  expiresInDays: z.literal(1).default(1),
});

export type CreateLeadDTO = z.infer<typeof createLeadSchema>;
export type UpdateLeadDTO = z.infer<typeof updateLeadSchema>;
export type ConfirmLeadDTO = z.infer<typeof confirmLeadSchema>;

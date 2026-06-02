import { z } from "zod";

export const createLeadSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Name too long"),
  shopName: z
    .string()
    .trim()
    .min(1, "Shop name is required")
    .max(160, "Shop name too long"),
  phone: z
    .string()
    .trim()
    .min(5, "Phone is required")
    .max(40, "Phone number too long"),
  email: z.string().trim().email("Valid email is required"),
  planId: z.string().min(1, "Please select a plan"),
});

export type CreateLeadRequest = z.infer<typeof createLeadSchema>;

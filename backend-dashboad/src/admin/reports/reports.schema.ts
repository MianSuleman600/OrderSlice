import { z } from "zod";

export const reportTypeSchema = z.object({
  reportType: z.enum(["shops", "leads", "orders", "finance", "subscriptions", "hybrid-billing", "hybrid-statement"]),
});

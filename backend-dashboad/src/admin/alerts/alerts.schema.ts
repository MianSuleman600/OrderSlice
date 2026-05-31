import { z } from "zod";

export const adminAlertsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  state: z.enum(["active", "open", "acknowledged", "resolved", "all"]).default("active"),
});

export const adminAlertParamsSchema = z.object({
  alertId: z.uuid(),
});

export type AdminAlertsQueryDTO = z.infer<typeof adminAlertsQuerySchema>;

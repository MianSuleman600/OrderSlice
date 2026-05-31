import { z } from "zod";

export const ownerReportParamsSchema = z.object({
  reportType: z.enum(["sales", "inventory", "orders", "payments"]),
});

export type OwnerReportType = z.infer<typeof ownerReportParamsSchema>["reportType"];

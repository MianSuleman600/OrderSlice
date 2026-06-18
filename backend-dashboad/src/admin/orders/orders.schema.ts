import { z } from "zod";

export const adminOrdersQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z
    .enum(["all", "new", "preparing", "out-for-delivery", "delayed", "completed", "cancelled", "rejected"])
    .default("all"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  shopId: z.string().uuid().optional(),
  sortBy: z.enum(["placedAt", "total", "status"]).default("placedAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type AdminOrdersQueryDTO = z.infer<typeof adminOrdersQuerySchema>;
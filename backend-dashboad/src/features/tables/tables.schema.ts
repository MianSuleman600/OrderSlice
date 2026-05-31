import { z } from "zod";

export const tableStatusEnum = z.enum(["available", "occupied", "reserved", "maintenance"]);
export const sectionEnum = z.enum(["Indoor", "Outdoor", "VIP", "Balcony"]);

export const createTableSchema = z.object({
  tableNumber: z.string().min(1).max(10).trim(),
  capacity: z.number().int().min(1).max(20).default(4),
  section: sectionEnum.default("Indoor"),
  status: tableStatusEnum.default("available"),
});

export const bulkCreateTablesSchema = z.object({
  tables: z.array(createTableSchema).min(1).max(100),
});

export const updateTableSchema = z.object({
  tableNumber: z.string().min(1).max(10).trim().optional(),
  capacity: z.number().int().min(1).max(20).optional(),
  section: sectionEnum.optional(),
  isActive: z.boolean().optional(),
});

export const updateTableStatusSchema = z.object({
  status: tableStatusEnum,
});

export const tableParamsSchema = z.object({
  tableId: z.string().uuid(),
});

export const listTablesQuerySchema = z.object({
  status: tableStatusEnum.optional(),
  section: sectionEnum.optional(),
  isActive: z.coerce.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const customerTablesQuerySchema = z.object({
  section: sectionEnum.optional(),
  capacity: z.coerce.number().int().min(1).optional(),
});

export type CreateTableDTO = z.infer<typeof createTableSchema>;
export type BulkCreateTablesDTO = z.infer<typeof bulkCreateTablesSchema>;
export type UpdateTableDTO = z.infer<typeof updateTableSchema>;
export type UpdateTableStatusDTO = z.infer<typeof updateTableStatusSchema>;
export type ListTablesQueryDTO = z.infer<typeof listTablesQuerySchema>;
export type CustomerTablesQueryDTO = z.infer<typeof customerTablesQuerySchema>;

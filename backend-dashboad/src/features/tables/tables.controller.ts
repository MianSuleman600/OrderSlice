import type { Request, Response } from "express";
import tablesService from "./tables.service.js";
import {
  createTableSchema,
  bulkCreateTablesSchema,
  updateTableSchema,
  updateTableStatusSchema,
  tableParamsSchema,
  listTablesQuerySchema,
  customerTablesQuerySchema,
} from "./tables.schema.js";
import { AppError } from "../../utils/AppError.js";

export const listTables = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  const query = listTablesQuerySchema.parse(req.query);
  const data = await tablesService.listTables(req.shopId, query);
  res.status(200).json({ success: true, data });
};

export const createTable = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  const body = createTableSchema.parse(req.body);
  const data = await tablesService.createTable(req.shopId, body);
  res.status(201).json({ success: true, message: "Table created", data });
};

export const bulkCreateTables = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  const body = bulkCreateTablesSchema.parse(req.body);
  const data = await tablesService.bulkCreateTables(req.shopId, body);
  res.status(201).json({ success: true, message: `${data.length} tables created`, data });
};

export const getTable = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  const { tableId } = tableParamsSchema.parse(req.params);
  const data = await tablesService.getTable(req.shopId, tableId);
  res.status(200).json({ success: true, data });
};

export const updateTable = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  const { tableId } = tableParamsSchema.parse(req.params);
  const body = updateTableSchema.parse(req.body);
  const data = await tablesService.updateTable(req.shopId, tableId, body);
  res.status(200).json({ success: true, message: "Table updated", data });
};

export const updateTableStatus = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  const { tableId } = tableParamsSchema.parse(req.params);
  const body = updateTableStatusSchema.parse(req.body);
  const data = await tablesService.updateStatus(req.shopId, tableId, body);
  res.status(200).json({ success: true, message: `Table status: ${body.status}`, data });
};

export const deleteTable = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  const { tableId } = tableParamsSchema.parse(req.params);
  const data = await tablesService.deleteTable(req.shopId, tableId);
  res.status(200).json({ success: true, message: data.message });
};

export const getAvailableTables = async (req: Request, res: Response) => {
  const shopId = req.params.shopId as string;
  if (!shopId) throw new AppError("Shop ID required", 400);
  const query = customerTablesQuerySchema.parse(req.query);
  const data = await tablesService.getAvailableTables(shopId, query);
  res.status(200).json({ success: true, data });
};

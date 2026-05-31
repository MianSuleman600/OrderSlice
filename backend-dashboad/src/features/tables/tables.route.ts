import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  listTables, createTable, bulkCreateTables, getTable,
  updateTable, updateTableStatus, deleteTable,
} from "./tables.controller.js";

const router = Router();
router.get("/tables", asyncHandler(listTables));
router.post("/tables", asyncHandler(createTable));
router.post("/tables/bulk", asyncHandler(bulkCreateTables));
router.get("/tables/:tableId", asyncHandler(getTable));
router.patch("/tables/:tableId", asyncHandler(updateTable));
router.patch("/tables/:tableId/status", asyncHandler(updateTableStatus));
router.delete("/tables/:tableId", asyncHandler(deleteTable));

export default router;

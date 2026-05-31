import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getSettings, updateSettings } from "./settings.controller.js";

const router = Router();
router.get("/settings", asyncHandler(getSettings));
router.put("/settings", asyncHandler(updateSettings));
export default router;

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  createBlockedPhone,
  listBlockedPhones,
  removeBlockedPhone,
} from "./phones.controller.js";

const router = Router();

router.get("/blocked-phones", asyncHandler(listBlockedPhones));
router.post("/blocked-phones", asyncHandler(createBlockedPhone));
router.delete("/blocked-phones/:id", asyncHandler(removeBlockedPhone));

export default router;

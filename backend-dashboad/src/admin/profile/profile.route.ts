import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getProfile, updateProfile } from "./profile.controller.js";

const router = Router();

router.get("/profile", asyncHandler(getProfile));
router.put("/profile", asyncHandler(updateProfile));

export default router;

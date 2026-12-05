import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { uploadSingleImage } from "../../utils/multer.js";
import { getProfile, updateProfile, uploadProfileImage } from "./profile.controller.js";

const router = Router();

router.get("/profile", asyncHandler(getProfile));
router.put("/profile", asyncHandler(updateProfile));
router.post("/profile/avatar", uploadSingleImage, asyncHandler(uploadProfileImage("avatar")));
router.post("/profile/cover", uploadSingleImage, asyncHandler(uploadProfileImage("cover")));

export default router;

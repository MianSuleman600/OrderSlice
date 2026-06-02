import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  listComments,
  getCommentsHistory,
  createComment,
} from "./comments.controller.js";

const router = Router();

router.get("/comments", asyncHandler(listComments));
router.get("/comments/history", asyncHandler(getCommentsHistory));
router.post("/comments", asyncHandler(createComment));

export default router;

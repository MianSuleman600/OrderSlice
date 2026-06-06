import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  listOrderComments,
  createCustomerComment,
} from "./comments.controller.js";

const router = Router();

router.get("/:orderId/comments", asyncHandler(listOrderComments));
router.post("/:orderId/comments", asyncHandler(createCustomerComment));

export default router;

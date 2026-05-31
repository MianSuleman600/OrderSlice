import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createLead } from "./lead.controller.js";

const router = Router();

router.post("/leads", asyncHandler(createLead));

export default router;

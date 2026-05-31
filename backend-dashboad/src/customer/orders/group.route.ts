// src/customer/orders/group.route.ts

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as ctrl from "./group.controller.js";

const router = Router();

router.post("/", asyncHandler(ctrl.getOrCreateGroupOrder));
router.post("/complete", asyncHandler(ctrl.completeGroupOrder));
router.get("/active", asyncHandler(ctrl.getActiveGroupOrder));

export default router;

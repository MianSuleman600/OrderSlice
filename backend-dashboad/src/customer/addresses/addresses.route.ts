// src/customer/addresses/addresses.route.ts

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as ctrl from "./addresses.controller.js";

const router = Router();

router.get("/", asyncHandler(ctrl.listAddresses));
router.post("/", asyncHandler(ctrl.createAddress));
router.patch("/:addressId", asyncHandler(ctrl.updateAddress));
router.delete("/:addressId", asyncHandler(ctrl.deleteAddress));

export default router;

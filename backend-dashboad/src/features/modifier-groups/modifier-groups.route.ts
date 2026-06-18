import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as ctrl from "./modifier-groups.controller.js";

// Mounted at /api/v1/menu-items/:menuItemId/modifier-groups (owner-auth applied upstream)
const router = Router({ mergeParams: true });

router.get("/",    asyncHandler(ctrl.listGroups));
router.post("/",   asyncHandler(ctrl.createGroup));

router.patch("/:groupId",  asyncHandler(ctrl.updateGroup));
router.delete("/:groupId", asyncHandler(ctrl.deleteGroup));

router.post("/:groupId/options",               asyncHandler(ctrl.addOption));
router.patch("/:groupId/options/:optionId",    asyncHandler(ctrl.updateOption));
router.delete("/:groupId/options/:optionId",   asyncHandler(ctrl.deleteOption));

export default router;

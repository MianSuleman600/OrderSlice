// src/customer/notifications/notifications.route.ts

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as ctrl from "./notifications.controller.js";

const router = Router();

router.get("/", asyncHandler(ctrl.getNotifications));
router.get("/unread-count", asyncHandler(ctrl.getUnreadCount));
router.get("/preferences", asyncHandler(ctrl.getPreferences));
router.patch("/preferences", asyncHandler(ctrl.updatePreferences));
router.patch("/:id/read", asyncHandler(ctrl.markNotificationRead));
router.patch("/read-all", asyncHandler(ctrl.markAllNotificationsRead));
router.post("/register-token", asyncHandler(ctrl.registerToken));
router.delete("/unregister-token", asyncHandler(ctrl.unregisterToken));

export default router;

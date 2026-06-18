import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { listNotifications, broadcastNotification, markNotificationRead, markAllNotificationsRead } from "./notifications.controller.js";

const router = Router();
router.get("/notifications", asyncHandler(listNotifications));
router.patch("/notifications/read-all", asyncHandler(markAllNotificationsRead));
router.patch("/notifications/:notificationId/read", asyncHandler(markNotificationRead));
router.post("/notifications/broadcast", asyncHandler(broadcastNotification));
export default router;

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  registerShopToken,
  unregisterShopToken,
  sendToCustomers,
} from "./notifications.controller.js";

const router = Router();

router.get("/notifications", asyncHandler(getNotifications));
router.get("/notifications/unread-count", asyncHandler(getUnreadCount));
router.patch("/notifications/read-all", asyncHandler(markAllNotificationsRead));
router.patch("/notifications/:notificationId/read", asyncHandler(markNotificationRead));
router.post("/notifications/register-token", asyncHandler(registerShopToken));
router.delete("/notifications/unregister-token", asyncHandler(unregisterShopToken));
router.post("/notifications/send-to-customers", asyncHandler(sendToCustomers));

export default router;

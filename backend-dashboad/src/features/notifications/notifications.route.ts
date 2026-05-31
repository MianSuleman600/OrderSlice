import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  sendToCustomers,
} from "./notifications.controller.js";

const router = Router();

router.get("/notifications", asyncHandler(getNotifications));
router.patch("/notifications/read-all", asyncHandler(markAllNotificationsRead));
router.patch("/notifications/:notificationId/read", asyncHandler(markNotificationRead));
router.post("/notifications/send-to-customers", asyncHandler(sendToCustomers));

export default router;

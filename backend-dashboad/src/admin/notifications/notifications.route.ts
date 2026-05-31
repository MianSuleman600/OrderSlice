import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { listNotifications, broadcastNotification } from "./notifications.controller.js";

const router = Router();
router.get("/notifications", asyncHandler(listNotifications));
router.post("/notifications/broadcast", asyncHandler(broadcastNotification));
export default router;

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { listTickets, updateTicket } from "./support.controller.js";

const router = Router();
router.get("/support", asyncHandler(listTickets));
router.patch("/support/:ticketId", asyncHandler(updateTicket));
export default router;

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { listTickets, createTicket, getTicket, updateTicket } from "./support.controller.js";

const router = Router();
router.get("/support", asyncHandler(listTickets));
router.post("/support", asyncHandler(createTicket));
router.get("/support/:ticketId", asyncHandler(getTicket));
router.patch("/support/:ticketId", asyncHandler(updateTicket));

export default router;

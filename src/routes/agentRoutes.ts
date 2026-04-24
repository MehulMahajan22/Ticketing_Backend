import { Router } from "express";
import { authMiddleware, requireRole } from "../middleware/auth";
import { listTickets, getTicketDetail, listAgents } from "../controllers/ticketController";
import { changeTicketStatus, addReply, reassignTicket, generateAIReply } from "../controllers/ticketOpsController";
import { validate } from "../middleware/validation";
import { ticketFilterSchema, ticketStatusChangeSchema, replySchema, ticketReassignSchema } from "../utils/validators";
import { UserRole } from "../types";

const router = Router();

// Apply auth middleware to all routes
router.use(authMiddleware);

// Agent and Admin routes
router.get("/tickets", validate(ticketFilterSchema), async (req, res, next) => {
  try {
    await listTickets(req, res);
  } catch (error) {
    next(error);
  }
});

router.get("/agents", async (req, res, next) => {
  try {
    await listAgents(req, res);
  } catch (error) {
    next(error);
  }
});

router.get("/tickets/:ticketId", async (req, res, next) => {
  try {
    await getTicketDetail(req, res);
  } catch (error) {
    next(error);
  }
});

router.patch("/tickets/:ticketId/status", validate(ticketStatusChangeSchema), async (req, res, next) => {
  try {
    await changeTicketStatus(req, res);
  } catch (error) {
    next(error);
  }
});

router.post("/tickets/:ticketId/replies", validate(replySchema), async (req, res, next) => {
  try {
    await addReply(req, res);
  } catch (error) {
    next(error);
  }
});

router.post("/tickets/:ticketId/ai-reply", async (req, res, next) => {
  try {
    await generateAIReply(req, res);
  } catch (error) {
    next(error);
  }
});

// Admin only routes
router.patch("/tickets/:ticketId/reassign", requireRole(UserRole.ADMIN), validate(ticketReassignSchema), async (req, res, next) => {
  try {
    await reassignTicket(req, res);
  } catch (error) {
    next(error);
  }
});

export default router;

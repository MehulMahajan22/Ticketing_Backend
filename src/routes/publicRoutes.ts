import { Router } from "express";
import { submitTicket, checkTicketStatus } from "../controllers/ticketController";
import { validate } from "../middleware/validation";
import { ticketSubmissionSchema } from "../utils/validators";

const router = Router();

router.post("/tickets", validate(ticketSubmissionSchema), async (req, res, next) => {
  try {
    await submitTicket(req, res);
  } catch (error) {
    next(error);
  }
});

router.get("/tickets/check", async (req, res, next) => {
  try {
    await checkTicketStatus(req, res);
  } catch (error) {
    next(error);
  }
});

export default router;
import { Router } from "express";
import { login, seedAgents } from "../controllers/authController";
import { validate } from "../middleware/validation";
import { agentLoginSchema } from "../utils/validators";

const router = Router();

router.post("/login", validate(agentLoginSchema), async (req, res, next) => {
  try {
    await login(req, res);
  } catch (error) {
    next(error);
  }
});

// Dev endpoint to seed initial agents
router.post("/seed-agents", async (req, res, next) => {
  try {
    await seedAgents(req, res);
  } catch (error) {
    next(error);
  }
});

export default router;
import express, { Application, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env, validateEnv } from "./config/env";
import { connectDatabase } from "./config/database";
import { errorHandler } from "./middleware/errorHandler";
import logger from "./utils/logger";
import { ApiResponse } from "./types";

// Routes
import authRoutes from "./routes/authRoutes";
import publicRoutes from "./routes/publicRoutes";
import agentRoutes from "./routes/agentRoutes";

const app: Application = express();

// Validate environment variables
validateEnv();

// Security middleware
app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigin,
    credentials: true,
  })
);

// Rate limiters
const publicLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.rateLimitMaxRequests,
  message: "Too many requests from this IP, please try again later.",
  skip: (req) => req.path === "/health",
});

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get("/health", (req: Request, res: Response) => {
  const response: ApiResponse = {
    success: true,
    data: { status: "ok", timestamp: new Date().toISOString() },
  };
  res.json(response);
});

// Apply rate limiting to public routes
app.use("/api/public", publicLimiter);

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/agent", agentRoutes);

// 404 handler
app.use((req: Request, res: Response) => {
  const response: ApiResponse = {
    success: false,
    error: { code: "NOT_FOUND", message: "Route not found" },
  };
  res.status(404).json(response);
});

// Error handler (must be last)
app.use(errorHandler);

logger.info("Backend server initialized");

// Start server
async function startServer() {
  try {
    await connectDatabase();
    const server = app.listen(env.port, () => {
      logger.info(`Server running on port ${env.port} in ${env.nodeEnv} mode`);
    });

    // Graceful shutdown
    process.on("SIGTERM", async () => {
      logger.info("SIGTERM received, shutting down gracefully");
      server.close(async () => {
        logger.info("Server closed");
        process.exit(0);
      });
    });
  } catch (error: any) {
    logger.error("Failed to start server: " + String(error));
    process.exit(1);
  }
}

startServer();

export default app;

import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { RequestWithAuth, JWTPayload } from "../types";
import { errors } from "../utils/errors";
import logger from "../utils/logger";

export function authMiddleware(req: RequestWithAuth, res: Response, next: NextFunction) {
  try {
    const token = extractToken(req as Request);
    if (!token) {
      throw errors.UNAUTHORIZED("Missing authorization token");
    }

    const decoded = jwt.verify(token, env.jwtSecret) as JWTPayload;
    req.user = decoded;
    next();
  } catch (error: any) {
    logger.warn("Auth failed: " + String(error.message));
    if (error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({
        success: false,
        error: { code: "TOKEN_EXPIRED", message: "Token expired" },
      });
    }
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({
        success: false,
        error: { code: "INVALID_TOKEN", message: "Invalid token" },
      });
    }
    if (error.code === "UNAUTHORIZED") {
      return res.status(401).json({
        success: false,
        error: { code: error.code, message: error.details?.message },
      });
    }
    next(error);
  }
}

export function requireRole(...roles: string[]) {
  return (req: RequestWithAuth, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Unauthorized" },
      });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Insufficient permissions" },
      });
    }
    next();
  };
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") return null;
  return parts[1];
}
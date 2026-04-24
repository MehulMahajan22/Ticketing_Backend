import { Request, Response, NextFunction } from "express";
import logger from "../utils/logger";
import { AppError } from "../utils/errors";
import { ApiResponse } from "../types";

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  logger.error("Error:", err);

  if (err instanceof AppError) {
    let message = "An error occurred";
    if (err.code === "VALIDATION_ERROR" && Array.isArray(err.details)) {
      message = err.details.map((d: any) => d.message).join(", ");
    } else if (err.details?.message) {
      message = err.details.message;
    }
    const response: ApiResponse = {
      success: false,
      error: {
        code: err.code,
        message,
        details: err.details,
      },
    };
    return res.status(err.statusCode).json(response);
  }

  if (err.code === "VALIDATION_ERROR") {
    const response: ApiResponse = {
      success: false,
      error: {
        code: err.code,
        message: "Validation failed",
        details: err.details,
      },
    };
    return res.status(400).json(response);
  }

  const response: ApiResponse = {
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: "Internal server error",
    },
  };
  res.status(500).json(response);
}
export class AppError extends Error {
  constructor(
    public code: string,
    public statusCode: number,
    public details?: any,
  ) {
    super();
    this.name = "AppError";
  }
}

export const errors = {
  VALIDATION_ERROR: (details?: any) => new AppError("VALIDATION_ERROR", 400, details),
  UNAUTHORIZED: (message = "Unauthorized") => new AppError("UNAUTHORIZED", 401, { message }),
  FORBIDDEN: (message = "Forbidden") => new AppError("FORBIDDEN", 403, { message }),
  NOT_FOUND: (resource: string) => new AppError("NOT_FOUND", 404, { message: `${resource} not found` }),
  CONFLICT: (message: string) => new AppError("CONFLICT", 409, { message }),
  INTERNAL_ERROR: () => new AppError("INTERNAL_ERROR", 500, { message: "Internal server error" }),
};
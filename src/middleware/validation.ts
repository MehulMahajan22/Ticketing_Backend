import { Request, Response, NextFunction } from "express";
import Joi from "joi";
import { validateInput } from "../utils/validators";
import { errors } from "../utils/errors";

export function validate(schema: Joi.ObjectSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = { ...req.body, ...req.query, ...req.params };
      const validated = validateInput(schema, data);
      req.body = validated;
      next();
    } catch (error: any) {
      next(errors.VALIDATION_ERROR(error.details));
    }
  };
}
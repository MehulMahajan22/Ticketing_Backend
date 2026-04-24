import Joi from "joi";

export const ticketSubmissionSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().email().lowercase().required(),
  subject: Joi.string().trim().min(5).max(200).required(),
  body: Joi.string().trim().min(10).max(5000).required(),
  priority: Joi.string().valid("low", "medium", "high", "urgent").default("medium"),
});

export const agentLoginSchema = Joi.object({
  email: Joi.string().email().lowercase().required(),
  password: Joi.string().min(6).required(),
});

export const ticketStatusChangeSchema = Joi.object({
  status: Joi.string().valid("open", "in_progress", "resolved", "closed").required(),
});

export const replySchema = Joi.object({
  body: Joi.string().trim().min(1).max(5000).required(),
});

export const ticketReassignSchema = Joi.object({
  assignedAgentId: Joi.string().length(24).hex().required(),
});

export const ticketFilterSchema = Joi.object({
  status: Joi.string().valid("open", "in_progress", "resolved", "closed"),
  priority: Joi.string().valid("low", "medium", "high", "urgent"),
  assignedAgentId: Joi.string().length(24).hex(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().trim().max(200).empty(""),
});

export const validateInput = (schema: Joi.ObjectSchema, data: any) => {
  const { error, value } = schema.validate(data, { abortEarly: false, stripUnknown: true });
  if (error) {
    const details = error.details.map((d: any) => ({
      field: d.path.join("."),
      message: d.message,
    }));
    throw { code: "VALIDATION_ERROR", details };
  }
  return value;
};

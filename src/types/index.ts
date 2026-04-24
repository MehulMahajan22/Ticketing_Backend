import { Request } from "express";

export enum TicketStatus {
  OPEN = "open",
  IN_PROGRESS = "in_progress",
  RESOLVED = "resolved",
  CLOSED = "closed",
}

export enum TicketPriority {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  URGENT = "urgent",
}

export enum UserRole {
  AGENT = "agent",
  ADMIN = "admin",
}

export enum EventType {
  TICKET_CREATED = "ticket_created",
  STATUS_CHANGED = "status_changed",
  ASSIGNED = "assigned",
  REASSIGNED = "reassigned",
  REPLY_ADDED = "reply_added",
}

export interface JWTPayload {
  agentId: string;
  email: string;
  role: UserRole;
}

export interface RequestWithAuth extends Request {
  user?: JWTPayload;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}
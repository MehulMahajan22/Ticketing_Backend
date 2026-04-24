import mongoose, { Schema, Document, Types } from "mongoose";
import { TicketStatus, TicketPriority } from "../types";

export interface ITicket extends Document {
  ticketId: string;
  customerName: string;
  customerEmail: string;
  subject: string;
  body: string;
  priority: TicketPriority;
  status: TicketStatus;
  assignedAgentId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ticketSchema = new Schema<ITicket>(
  {
    ticketId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customerName: {
      type: String,
      required: true,
    },
    customerEmail: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    subject: {
      type: String,
      required: true,
    },
    body: {
      type: String,
      required: true,
    },
    priority: {
      type: String,
      enum: Object.values(TicketPriority),
      default: TicketPriority.MEDIUM,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(TicketStatus),
      default: TicketStatus.OPEN,
      index: true,
    },
    assignedAgentId: {
      type: Schema.Types.ObjectId,
      ref: "Agent",
      index: true,
    },
  },
  { timestamps: true }
);

// Compound index for efficient querying by agent and status
ticketSchema.index({ assignedAgentId: 1, status: 1 });
ticketSchema.index({ customerEmail: 1, ticketId: 1 });

export const Ticket = mongoose.model<ITicket>("Ticket", ticketSchema);
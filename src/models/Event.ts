import mongoose, { Schema, Document, Types } from "mongoose";
import { EventType } from "../types";

export interface IEvent extends Document {
  ticketId: Types.ObjectId;
  agentId?: Types.ObjectId;
  type: EventType;
  data: Record<string, any>;
  createdAt: Date;
}

const eventSchema = new Schema<IEvent>(
  {
    ticketId: {
      type: Schema.Types.ObjectId,
      ref: "Ticket",
      required: true,
      index: true,
    },
    agentId: {
      type: Schema.Types.ObjectId,
      ref: "Agent",
    },
    type: {
      type: String,
      enum: Object.values(EventType),
      required: true,
      index: true,
    },
    data: {
      type: Schema.Types.Mixed,
      default: {},
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Index for efficient timeline queries
eventSchema.index({ ticketId: 1, createdAt: -1 });

export const Event = mongoose.model<IEvent>("Event", eventSchema);

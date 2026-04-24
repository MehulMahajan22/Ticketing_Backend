import mongoose, { Schema, Document, Types } from "mongoose";

export interface IReply extends Document {
  ticketId: Types.ObjectId;
  agentId: Types.ObjectId;
  body: string;
  isInternal: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const replySchema = new Schema<IReply>(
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
      required: true,
    },
    body: {
      type: String,
      required: true,
    },
    isInternal: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Index for efficient querying of replies by ticket
replySchema.index({ ticketId: 1, createdAt: -1 });

export const Reply = mongoose.model<IReply>("Reply", replySchema);
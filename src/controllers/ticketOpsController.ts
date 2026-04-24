import { Response } from "express";
import { Ticket } from "../models/Ticket";
import { Agent } from "../models/Agent";
import { Event } from "../models/Event";
import { Reply } from "../models/Reply";
import { errors } from "../utils/errors";
import logger from "../utils/logger";
import { env } from "../config/env";
import { RequestWithAuth, ApiResponse, EventType, UserRole, TicketStatus } from "../types";

export async function changeTicketStatus(req: RequestWithAuth, res: Response) {
  try {
    const { ticketId } = req.params;
    const { status } = req.body;

    if (!req.user) {
      throw errors.UNAUTHORIZED();
    }

    const ticket = await Ticket.findById(ticketId);
    if (!ticket) {
      throw errors.NOT_FOUND("Ticket");
    }

    const agent = await Agent.findById(req.user.agentId);
    if (!agent) {
      throw errors.NOT_FOUND("Agent");
    }

    // Check authorization
    if (agent.role === UserRole.AGENT && ticket.assignedAgentId?.toString() !== agent._id.toString()) {
      throw errors.FORBIDDEN("You can only modify assigned tickets");
    }

    const oldStatus = ticket.status;
    ticket.status = status;
    await ticket.save();

    // Log event
    await Event.create({
      ticketId: ticket._id,
      agentId: agent._id,
      type: EventType.STATUS_CHANGED,
      createdAt: new Date(),
      data: { oldStatus, newStatus: status },
    });

    logger.info(`Ticket ${ticketId} status changed: ${oldStatus} -> ${status}`);

    const response: ApiResponse = {
      success: true,
      data: { ticket },
    };
    res.json(response);
  } catch (error) {
    throw error;
  }
}

export async function addReply(req: RequestWithAuth, res: Response) {
  try {
    const { ticketId } = req.params;
    const { body } = req.body;

    if (!req.user) {
      throw errors.UNAUTHORIZED();
    }

    const ticket = await Ticket.findById(ticketId);
    if (!ticket) {
      throw errors.NOT_FOUND("Ticket");
    }

    const agent = await Agent.findById(req.user.agentId);
    if (!agent) {
      throw errors.NOT_FOUND("Agent");
    }

    // Check authorization
    if (agent.role === UserRole.AGENT && ticket.assignedAgentId?.toString() !== agent._id.toString()) {
      throw errors.FORBIDDEN("You can only reply to assigned tickets");
    }

    const reply = await Reply.create({
      ticketId: ticket._id,
      agentId: agent._id,
      body,
      isInternal: false,
    });

    // Log event
    await Event.create({
      ticketId: ticket._id,
      agentId: agent._id,
      type: EventType.REPLY_ADDED,
      createdAt: new Date(),
      data: { replyId: reply._id },
    });

    logger.info(`Reply added to ticket ${ticketId}`);

    const response: ApiResponse = {
      success: true,
      data: { reply },
    };
    res.status(201).json(response);
  } catch (error) {
    throw error;
  }
}

export async function generateAIReply(req: RequestWithAuth, res: Response) {
  try {
    if (!req.user) {
      throw errors.UNAUTHORIZED();
    }

    const { ticketId } = req.params;
    const ticket = await Ticket.findById(ticketId);
    if (!ticket) {
      throw errors.NOT_FOUND("Ticket");
    }

    const agent = await Agent.findById(req.user.agentId);
    if (!agent) {
      throw errors.NOT_FOUND("Agent");
    }

    if (agent.role === UserRole.AGENT && ticket.assignedAgentId?.toString() !== agent._id.toString()) {
      throw errors.FORBIDDEN("You can only draft replies for assigned tickets");
    }

    if (!env.googleApiKey) {
      logger.error({ ticketId: ticket._id.toString(), agentId: agent._id.toString() }, "AI reply generation failed: missing GOOGLE_API_KEY");
      throw errors.INTERNAL_ERROR();
    }

    const { draftText } = req.body as { draftText?: string };
    const latestReply = await Reply.findOne({ ticketId: ticket._id }).sort({ createdAt: -1 });
    const promptParts: string[] = [
      "You are a helpful support agent. Write a concise, plain-text customer-facing message in chat style.",
      "Do not use email formatting, greetings, signatures, or subject lines.",
      `Subject: ${ticket.subject}`,
      `Priority: ${ticket.priority}`,
      `Status: ${ticket.status}`,
      `Customer name: ${ticket.customerName}`,
      `Customer email: ${ticket.customerEmail}`,
      `Problem description: ${ticket.body}`,
    ];

    if (latestReply) {
      promptParts.push(`Most recent support message: ${latestReply.body}`);
    }

    if (draftText?.trim()) {
      promptParts.push(
        `Agent draft to improve: ${draftText.trim()}`,
        "Polish the above draft into a better customer-facing reply that can be shared directly as chat text."
      );
    } else {
      promptParts.push(
        "Create a direct chat-style response that acknowledges the customer's issue, explains next steps clearly, and can be shared directly with the customer."
      );
    }

    const prompt = promptParts.join("\n");

    logger.info(
      {
        ticketId: ticket._id.toString(),
        agentId: agent._id.toString(),
        promptLength: prompt.length,
      },
      "Sending AI generation request"
    );

    const aiResponse = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-goog-api-key": env.googleApiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }],
            },
          ],
        }),
      }
    );

    const responseText = await aiResponse.text();
    let payload: any;
    try {
      payload = responseText ? JSON.parse(responseText) : null;
    } catch {
      payload = responseText;
    }

    if (!aiResponse.ok) {
      logger.error(
        {
          ticketId: ticket._id.toString(),
          agentId: agent._id.toString(),
          status: aiResponse.status,
          statusText: aiResponse.statusText,
          response: payload,
        },
        "AI generation failed"
      );
      throw errors.INTERNAL_ERROR();
    }

    const generatedReply =
      payload?.candidates?.[0]?.output ||
      payload?.candidates?.[0]?.content?.[0]?.text ||
      payload?.candidates?.[0]?.content?.parts?.[0]?.text ||
      payload?.candidates?.[0]?.content ||
      "";

    if (!generatedReply || typeof generatedReply !== "string") {
      logger.error(
        {
          ticketId: ticket._id.toString(),
          agentId: agent._id.toString(),
          payload,
        },
        "AI reply generation returned an unexpected response"
      );
      throw errors.INTERNAL_ERROR();
    }

    const response: ApiResponse = {
      success: true,
      data: { generatedReply },
    };

    res.json(response);
  } catch (error) {
    throw error;
  }
}

export async function reassignTicket(req: RequestWithAuth, res: Response) {
  try {
    const { ticketId } = req.params;
    const { assignedAgentId } = req.body;

    if (!req.user) {
      throw errors.UNAUTHORIZED();
    }

    const ticket = await Ticket.findById(ticketId);
    if (!ticket) {
      throw errors.NOT_FOUND("Ticket");
    }

    const admin = await Agent.findById(req.user.agentId);
    if (!admin || admin.role !== UserRole.ADMIN) {
      throw errors.FORBIDDEN("Only admins can reassign tickets");
    }

    if (ticket.status !== TicketStatus.OPEN) {
      throw errors.FORBIDDEN("Tickets can only be reassigned while status is open");
    }

    const newAgent = await Agent.findById(assignedAgentId);
    if (!newAgent) {
      throw errors.NOT_FOUND("Agent");
    }

    const oldAgentId = ticket.assignedAgentId;
    ticket.assignedAgentId = newAgent._id;
    await ticket.save();

    // Log event
    await Event.create({
      ticketId: ticket._id,
      agentId: admin._id,
      type: EventType.REASSIGNED,
      createdAt: new Date(),
      data: { oldAgentId, newAgentId: newAgent._id },
    });

    logger.info(`Ticket ${ticketId} reassigned to ${newAgent.email}`);

    const response: ApiResponse = {
      success: true,
      data: { ticket },
    };
    res.json(response);
  } catch (error) {
    throw error;
  }
}

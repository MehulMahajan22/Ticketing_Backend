import { Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { Ticket } from "../models/Ticket";
import { Agent } from "../models/Agent";
import { Event } from "../models/Event";
import { Reply } from "../models/Reply";
import { errors } from "../utils/errors";
import logger from "../utils/logger";
import { RequestWithAuth, ApiResponse, EventType, UserRole, TicketStatus } from "../types";

async function getNextRoundRobinAgent() {
  const eligibleAgents = await Agent.find({
    role: UserRole.AGENT,
    isActive: true,
  })
    .select("_id name email")
    .sort({ createdAt: 1, _id: 1 });

  if (eligibleAgents.length === 0) {
    return null;
  }

  const eligibleAgentIds = eligibleAgents.map((agent) => agent._id);
  const lastAssignedTicket = await Ticket.findOne({
    assignedAgentId: { $in: eligibleAgentIds },
  })
    .sort({ createdAt: -1, _id: -1 })
    .select("assignedAgentId");

  if (!lastAssignedTicket?.assignedAgentId) {
    return eligibleAgents[0];
  }

  const lastAssignedAgentId = lastAssignedTicket.assignedAgentId.toString();
  const lastAssignedIndex = eligibleAgents.findIndex(
    (agent) => agent._id.toString() === lastAssignedAgentId
  );

  if (lastAssignedIndex === -1) {
    return eligibleAgents[0];
  }

  return eligibleAgents[(lastAssignedIndex + 1) % eligibleAgents.length];
}

export async function submitTicket(req: any, res: Response) {
  try {
    const { name, email, subject, body, priority } = req.body;
    const ticketId = uuidv4();
    const assignedAgent = await getNextRoundRobinAgent();

    const ticket = await Ticket.create({
      ticketId,
      customerName: name,
      customerEmail: email,
      subject,
      body,
      priority: priority || "medium",
      assignedAgentId: assignedAgent?._id,
    });

    // Log event
    await Event.create({
      ticketId: ticket._id,
      type: EventType.TICKET_CREATED,
      createdAt: new Date(),
      data: {
        initialPriority: ticket.priority,
        assignedAgentId: assignedAgent?._id || null,
      },
    });

    if (assignedAgent) {
      await Event.create({
        ticketId: ticket._id,
        type: EventType.ASSIGNED,
        createdAt: new Date(),
        data: {
          assignedAgentId: assignedAgent._id,
          assignedAgentEmail: assignedAgent.email,
          assignedAgentName: assignedAgent.name,
          strategy: "round_robin",
        },
      });
    }

    logger.info(
      `Ticket created: ${ticketId}${assignedAgent ? ` assigned to ${assignedAgent.email}` : " with no eligible agent"}`
    );

    const response: ApiResponse = {
      success: true,
      data: {
        ticketId: ticket.ticketId,
        ticketObjectId: ticket._id,
        assignedAgentId: assignedAgent?._id || null,
      },
    };
    res.status(201).json(response);
  } catch (error) {
    throw error;
  }
}

export async function checkTicketStatus(req: any, res: Response) {
  try {
    const { ticketId, email } = req.query;

    const ticket = await Ticket.findOne({
      ticketId,
      customerEmail: email.toLowerCase(),
    });

    if (!ticket) {
      throw errors.NOT_FOUND("Ticket");
    }

    // Get latest reply
    const latestReply = await Reply.findOne({ ticketId: ticket._id })
      .sort({ createdAt: -1 })
      .populate("agentId", "name email");

    const response: ApiResponse = {
      success: true,
      data: {
        ticket: {
          ticketId: ticket.ticketId,
          subject: ticket.subject,
          status: ticket.status,
          priority: ticket.priority,
          createdAt: ticket.createdAt,
        },
        latestReply: latestReply
          ? {
              body: latestReply.body,
              agentName: (latestReply.agentId as any)?.name,
              createdAt: latestReply.createdAt,
            }
          : null,
      },
    };
    res.json(response);
  } catch (error) {
    throw error;
  }
}

export async function listTickets(req: RequestWithAuth, res: Response) {
  try {
    const {
      status,
      priority,
      assignedAgentId,
      search,
    } = req.body;

    // ✅ pagination safe parsing
    const pageNumber = Number(req.body.page) || 1;
    const limitNumber = Number(req.body.limit) || 10;

    if (!req.user) {
      throw errors.UNAUTHORIZED();
    }

    const agent = await Agent.findById(req.user.agentId);
    if (!agent) {
      throw errors.NOT_FOUND("Agent");
    }

    const query: any = {};

    if (status) query.status = status;
    if (priority) query.priority = priority;

    // ✅ Role-based filtering
    if (agent.role === UserRole.AGENT) {
      query.assignedAgentId = agent._id;
    } else if (assignedAgentId) {
      query.assignedAgentId = assignedAgentId;
    }

    // ✅ FIXED search handling
    if (
      search &&
      typeof search === "string" &&
      search.trim().length > 0
    ) {
      query.$or = [
        { subject: { $regex: search.trim(), $options: "i" } },
        { body: { $regex: search.trim(), $options: "i" } },
      ];
    }

    const skip = (pageNumber - 1) * limitNumber;

    const tickets = await Ticket.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNumber)
      .populate("assignedAgentId", "name email");

    const total = await Ticket.countDocuments(query);

    const response: ApiResponse = {
      success: true,
      data: {
        tickets,
        pagination: {
          total,
          page: pageNumber,
          limit: limitNumber,
          pages: Math.ceil(total / limitNumber),
        },
      },
    };

    res.json(response);
  } catch (error) {
    throw error;
  }
}

export async function listAgents(req: RequestWithAuth, res: Response) {
  try {
    if (!req.user) {
      throw errors.UNAUTHORIZED();
    }

    const requester = await Agent.findById(req.user.agentId);
    if (!requester) {
      throw errors.NOT_FOUND("Agent");
    }

    const query =
      requester.role === UserRole.ADMIN
        ? { isActive: true }
        : { _id: requester._id, isActive: true };

    const agents = await Agent.find(query)
      .select("name email role isActive createdAt")
      .sort({ name: 1 });

    const response: ApiResponse = {
      success: true,
      data: { agents },
    };
    res.json(response);
  } catch (error) {
    throw error;
  }
}

export async function getTicketDetail(req: RequestWithAuth, res: Response) {
  try {
    const { ticketId } = req.params;

    if (!req.user) {
      throw errors.UNAUTHORIZED();
    }

    const ticket = await Ticket.findById(ticketId).populate("assignedAgentId", "name email");

    if (!ticket) {
      throw errors.NOT_FOUND("Ticket");
    }

    // Authorization check
    const agent = await Agent.findById(req.user.agentId);
    if (!agent) {
      throw errors.NOT_FOUND("Agent");
    }

    const assignedAgentId = ticket.assignedAgentId
      ? String((ticket.assignedAgentId as any)._id ?? ticket.assignedAgentId)
      : null;

    if (agent.role === UserRole.AGENT && assignedAgentId !== agent._id.toString()) {
      throw errors.FORBIDDEN("You can only view tickets assigned to you");
    }

    // Get timeline (events + replies)
    const events = await Event.find({ ticketId: ticket._id }).sort({ createdAt: 1 });
    const replies = await Reply.find({ ticketId: ticket._id })
      .sort({ createdAt: 1 })
      .populate("agentId", "name email");

    const response: ApiResponse = {
      success: true,
      data: {
        ticket,
        timeline: { events, replies },
      },
    };
    res.json(response);
  } catch (error) {
    throw error;
  }
}

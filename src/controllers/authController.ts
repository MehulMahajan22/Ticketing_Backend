import { Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { Agent } from "../models/Agent";
import { errors } from "../utils/errors";
import logger from "../utils/logger";
import { RequestWithAuth, UserRole, JWTPayload, ApiResponse } from "../types";

export async function login(req: any, res: Response) {
  try {
    const { email, password } = req.body;
    const agent = await Agent.findOne({ email });

    if (!agent) {
      throw errors.UNAUTHORIZED("Invalid email or password");
    }

    let isPasswordValid = await agent.comparePassword(password);

    // Migrate legacy development records that may have been inserted without hashing.
    if (!isPasswordValid && env.nodeEnv === "development" && agent.password === password) {
      agent.password = password;
      await agent.save();
      isPasswordValid = true;
    }

    if (!isPasswordValid) {
      throw errors.UNAUTHORIZED("Invalid email or password");
    }

    if (!agent.isActive) {
      throw errors.FORBIDDEN("Agent account is inactive");
    }

    const payload: JWTPayload = {
      agentId: agent._id.toString(),
      email: agent.email,
      role: agent.role,
    };

    const token = jwt.sign(payload, env.jwtSecret, {
      expiresIn: env.jwtExpiresIn,
    } as any);

    logger.info(`Agent logged in: ${email}`);

    const response: ApiResponse = {
      success: true,
      data: {
        token,
        agent: {
          id: agent._id,
          email: agent.email,
          name: agent.name,
          role: agent.role,
        },
      },
    };
    res.json(response);
  } catch (error) {
    throw error;
  }
}

export async function seedAgents(req: any, res: Response) {
  try {
    // Only allow in development
    if (env.nodeEnv !== "development") {
      throw errors.FORBIDDEN("Seeding is only allowed in development");
    }

    const agents = [
      {
        email: "agent1@xriseai.com",
        password: "password123",
        name: "Agent One",
        role: UserRole.AGENT,
      },
      {
        email: "admin@xriseai.com",
        password: "password123",
        name: "Admin User",
        role: UserRole.ADMIN,
      },
    ];

    let createdCount = 0;
    let updatedCount = 0;

    for (const agentData of agents) {
      const existingAgent = await Agent.findOne({ email: agentData.email });

      if (!existingAgent) {
        await Agent.create(agentData);
        createdCount += 1;
        continue;
      }

      existingAgent.name = agentData.name;
      existingAgent.role = agentData.role;
      existingAgent.password = agentData.password;
      existingAgent.isActive = true;
      await existingAgent.save();
      updatedCount += 1;
    }

    logger.info(`Agents seeded successfully (created: ${createdCount}, updated: ${updatedCount})`);

    const response: ApiResponse = {
      success: true,
      data: {
        message:
          createdCount === 0 && updatedCount > 0
            ? "Demo agents refreshed"
            : "Demo agents ready",
        count: agents.length,
        createdCount,
        updatedCount,
      },
    };
    res.json(response);
  } catch (error) {
    throw error;
  }
}

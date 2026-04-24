import mongoose from "mongoose";
import logger from "../utils/logger";
import { env } from "./env";

export async function connectDatabase() {
  try {
    await mongoose.connect(env.mongodbUri);
    logger.info("MongoDB connected successfully");
    return mongoose.connection;
  } catch (error: any) {
    logger.error("MongoDB connection failed: " + String(error));
    process.exit(1);
  }
}

export async function disconnectDatabase() {
  try {
    await mongoose.disconnect();
    logger.info("MongoDB disconnected");
  } catch (error: any) {
    logger.error("MongoDB disconnection failed: " + String(error));
  }
}
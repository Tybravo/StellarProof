/**
 * Process and database health, as reported by every health endpoint.
 */
import mongoose from "mongoose";

export type DatabaseStatus = "disconnected" | "connected" | "connecting" | "disconnecting" | "unknown";

export interface HealthReport {
  status: "ok" | "degraded";
  service: string;
  timestamp: string;
  uptime: number;
  database: { status: DatabaseStatus };
}

const DATABASE_STATUS: Record<number, DatabaseStatus> = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

export function getHealthReport(): HealthReport {
  const database = DATABASE_STATUS[mongoose.connection.readyState] ?? "unknown";
  return {
    status: database === "connected" ? "ok" : "degraded",
    service: "stellarproof-backend",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: { status: database },
  };
}

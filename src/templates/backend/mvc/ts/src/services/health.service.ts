import { getDatabaseStatus, type DatabaseStatus } from "../config/database.js";

export interface LivenessStatus {
  status: "ok";
  uptimeSeconds: number;
  timestamp: string;
}

export interface HealthStatus {
  status: "ok" | "degraded";
  uptimeSeconds: number;
  timestamp: string;
  database: Pick<DatabaseStatus, "status" | "connected">;
}

export function getLivenessStatus(): LivenessStatus {
  return {
    status: "ok",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

export function getHealthStatus(): HealthStatus {
  const database = getDatabaseStatus();

  return {
    status: database.connected ? "ok" : "degraded",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      status: database.status,
      connected: database.connected,
    },
  };
}
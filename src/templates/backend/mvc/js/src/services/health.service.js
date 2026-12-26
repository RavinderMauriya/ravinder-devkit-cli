import { getDatabaseStatus } from "../config/database.js";

export function getLivenessStatus() {
  return {
    status: "ok",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

export function getHealthStatus() {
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

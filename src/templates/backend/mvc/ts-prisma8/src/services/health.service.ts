import { pingDB } from "../config/database.js";

export interface LivenessStatus {
  status: "ok";
  uptimeSeconds: number;
  timestamp: string;
}

export interface ReadinessStatus {
  status: "ok" | "degraded";
  uptimeSeconds: number;
  timestamp: string;
  database: {
    status: "connected" | "disconnected";
    connected: boolean;
  };
}

/**
 * Return basic process liveness metadata without hitting PostgreSQL.
 */
export function getLivenessStatus(): LivenessStatus {
  return {
    status: "ok",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

/**
 * Probe live PostgreSQL connectivity and return readiness status.
 */
export async function getReadinessStatus(): Promise<ReadinessStatus> {
  const connected = await pingDB();
  const dbStatus = connected ? "connected" : "disconnected";

  return {
    status: connected ? "ok" : "degraded",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      status: dbStatus,
      connected,
    },
  };
}

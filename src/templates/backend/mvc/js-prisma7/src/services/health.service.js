import { pingDB } from "../config/database.js";

/**
 * Return basic process liveness metadata without hitting PostgreSQL.
 *
 * @returns {{ status: string, uptimeSeconds: number, timestamp: string }}
 */
export function getLivenessStatus() {
  return {
    status: "ok",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

/**
 * Probe live PostgreSQL connectivity and return readiness status.
 *
 * @returns {Promise<{ status: string, uptimeSeconds: number, timestamp: string, database: { status: string, connected: boolean } }>}
 */
export async function getReadinessStatus() {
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

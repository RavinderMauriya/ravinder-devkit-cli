import { createDatabaseClient } from "../prisma/db.js";

let db = null;
let connected = false;

function redactUriCredentials(message) {
  return message.replace(/(postgres(?:ql)?:\/\/)[^@\s]+@/gi, "$1***@");
}

/**
 * Return the active Prisma 8 PostgreSQL client after connectDB().
 */
export function getDb() {
  if (!db) {
    throw new Error("PostgreSQL client has not been initialized.");
  }

  return db;
}

/**
 * Probe PostgreSQL connectivity via SELECT 1.
 *
 * @returns {Promise<boolean>}
 */
export async function pingDB() {
  if (!db || !connected) {
    return false;
  }

  try {
    await db.query(
      db.raw.sql`SELECT 1 AS ok`.returnsRow({ ok: "pg/int4@1" }).build()
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Read current PostgreSQL connection status.
 *
 * @returns {{ status: string, connected: boolean }}
 */
export function getDatabaseStatus() {
  return {
    status: connected ? "connected" : "disconnected",
    connected,
  };
}

/**
 * Initialize the Prisma 8 PostgreSQL client and verify connectivity via SELECT 1 before listening.
 *
 * @param {string} databaseUrl
 */
export async function connectDB(databaseUrl) {
  if (typeof databaseUrl !== "string" || databaseUrl.trim().length === 0) {
    throw new Error(
      "Cannot connect to PostgreSQL: DATABASE_URL must be a non-empty string."
    );
  }

  if (connected && db) {
    return db;
  }

  const client = createDatabaseClient(databaseUrl.trim());

  try {
    await client.connect({ url: databaseUrl.trim() });
    await client.query(
      client.raw.sql`SELECT 1 AS ok`.returnsRow({ ok: "pg/int4@1" }).build()
    );
    db = client;
    connected = true;
    return db;
  } catch (error) {
    connected = false;
    await client.close().catch(() => {});
    const rawMessage = error instanceof Error ? error.message : String(error);
    throw new Error(
      `PostgreSQL connection failed: ${redactUriCredentials(rawMessage)}`
    );
  }
}

/**
 * Close the active Prisma 8 PostgreSQL client if initialized.
 *
 * @returns {Promise<void>}
 */
export async function disconnectDB() {
  if (!db) {
    connected = false;
    return;
  }

  const activeClient = db;
  db = null;
  connected = false;
  await activeClient.close();
}

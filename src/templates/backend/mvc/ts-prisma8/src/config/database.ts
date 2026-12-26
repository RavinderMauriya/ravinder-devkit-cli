import { createDatabaseClient, type Prisma8Client } from "../prisma/db.js";

export interface DatabaseStatus {
  status: "connected" | "disconnected";
  connected: boolean;
}

let db: Prisma8Client | null = null;
let connected = false;

function redactUriCredentials(message: string): string {
  return message.replace(/(postgres(?:ql)?:\/\/)[^@\s]+@/gi, "$1***@");
}

/**
 * Return the active Prisma 8 PostgreSQL client after connectDB().
 */
export function getDb(): Prisma8Client {
  if (!db) {
    throw new Error("PostgreSQL client has not been initialized.");
  }

  return db;
}

/**
 * Probe PostgreSQL connectivity via SELECT 1.
 */
export async function pingDB(): Promise<boolean> {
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
 */
export function getDatabaseStatus(): DatabaseStatus {
  return {
    status: connected ? "connected" : "disconnected",
    connected,
  };
}

/**
 * Initialize the Prisma 8 PostgreSQL client and verify connectivity via SELECT 1 before listening.
 */
export async function connectDB(databaseUrl: string): Promise<Prisma8Client> {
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
 */
export async function disconnectDB(): Promise<void> {
  if (!db) {
    connected = false;
    return;
  }

  const activeClient = db;
  db = null;
  connected = false;
  await activeClient.close();
}

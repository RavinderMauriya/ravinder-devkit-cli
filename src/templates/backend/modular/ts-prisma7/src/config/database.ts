import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

export interface DatabaseStatus {
  status: "connected" | "disconnected";
  connected: boolean;
}

let prisma: PrismaClient | null = null;
let connected = false;

function redactUriCredentials(message: string): string {
  return message.replace(/(postgres(?:ql)?:\/\/)[^@\s]+@/gi, "$1***@");
}

/**
 * Create a PrismaClient configured with the @prisma/adapter-pg driver adapter.
 */
export function createPrismaClient(databaseUrl: string): PrismaClient {
  if (typeof databaseUrl !== "string" || databaseUrl.trim().length === 0) {
    throw new Error(
      "Cannot connect to PostgreSQL: DATABASE_URL must be a non-empty string."
    );
  }

  const adapter = new PrismaPg({ connectionString: databaseUrl.trim() });
  return new PrismaClient({ adapter });
}

/**
 * Return the active PrismaClient instance after connectDB().
 */
export function getPrisma(): PrismaClient {
  if (!prisma) {
    throw new Error("PostgreSQL client has not been initialized.");
  }

  return prisma;
}

/**
 * Probe PostgreSQL connectivity via SELECT 1.
 */
export async function pingDB(): Promise<boolean> {
  if (!prisma || !connected) {
    return false;
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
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
 * Initialize PrismaClient and verify PostgreSQL connectivity before listening.
 */
export async function connectDB(databaseUrl: string): Promise<PrismaClient> {
  if (connected && prisma) {
    return prisma;
  }

  const client = createPrismaClient(databaseUrl);

  try {
    await client.$queryRaw`SELECT 1`;
    prisma = client;
    connected = true;
    return prisma;
  } catch (error) {
    connected = false;
    await client.$disconnect().catch(() => {});
    const rawMessage = error instanceof Error ? error.message : String(error);
    throw new Error(
      `PostgreSQL connection failed: ${redactUriCredentials(rawMessage)}`
    );
  }
}

/**
 * Disconnect the active PrismaClient if initialized.
 */
export async function disconnectDB(): Promise<void> {
  if (!prisma) {
    connected = false;
    return;
  }

  const activeClient = prisma;
  prisma = null;
  connected = false;
  await activeClient.$disconnect();
}

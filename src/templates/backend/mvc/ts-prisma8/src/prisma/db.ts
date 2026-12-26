import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "./contract.js";
import contractJson from "./contract.json" with { type: "json" };

export const contract = contractFromJson<Contract>(contractJson);

/**
 * Create a lazy PostgreSQL ORM client bound to the emitted Prisma 8 contract.
 */
export function createDatabaseClient(databaseUrl?: string) {
  const normalizedUrl =
    typeof databaseUrl === "string" && databaseUrl.trim().length > 0
      ? databaseUrl.trim()
      : undefined;

  if (normalizedUrl) {
    return postgres({
      contract,
      url: normalizedUrl,
    });
  }

  return postgres({ contract });
}

export type Prisma8Client = ReturnType<typeof createDatabaseClient>;

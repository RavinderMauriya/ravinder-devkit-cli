import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import contractJson from "./contract.json" with { type: "json" };

export const contract = contractFromJson(contractJson);

/**
 * Create a lazy PostgreSQL ORM client bound to the emitted Prisma 8 contract.
 *
 * @param {string} [databaseUrl]
 */
export function createDatabaseClient(databaseUrl) {
  const normalizedUrl =
    typeof databaseUrl === "string" && databaseUrl.trim().length > 0
      ? databaseUrl.trim()
      : undefined;

  return postgres({
    contract,
    ...(normalizedUrl ? { url: normalizedUrl } : {}),
  });
}

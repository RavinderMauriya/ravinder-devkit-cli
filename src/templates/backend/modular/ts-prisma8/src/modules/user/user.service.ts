import type { Scalars } from "@prisma/orm-postgres/components/runtime";
import { isStructuredError } from "@prisma/orm-postgres/runtime";
import { getDb } from "../../config/database.js";
import type { Models } from "../../prisma/contract.js";

export type UserRow = Scalars<Models.public_User>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface HttpStatusError extends Error {
  statusCode: number;
}

interface SqlDriverErrorLike {
  sqlState?: unknown;
  cause?: {
    code?: unknown;
  };
}

function createHttpError(message: string, statusCode: number): HttpStatusError {
  const error = new Error(message) as HttpStatusError;
  error.statusCode = statusCode;
  return error;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseUserId(rawId: unknown): number {
  if (typeof rawId !== "string" || !/^\d+$/.test(rawId.trim())) {
    throw createHttpError("User id must be a positive integer.", 400);
  }

  const id = Number(rawId.trim());
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw createHttpError("User id must be a positive integer.", 400);
  }

  return id;
}

function validateName(name: unknown): string {
  if (typeof name !== "string" || name.trim().length === 0) {
    throw createHttpError("Name must be a non-empty string.", 400);
  }

  return name.trim();
}

function validateEmail(email: unknown): string {
  if (typeof email !== "string") {
    throw createHttpError("A valid email address is required.", 400);
  }

  const normalized = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) {
    throw createHttpError("A valid email address is required.", 400);
  }

  return normalized;
}

function handlePrismaError(error: unknown): never {
  const errObj = (
    typeof error === "object" && error !== null ? error : {}
  ) as SqlDriverErrorLike;

  if (errObj.sqlState === "23505" || errObj.cause?.code === "23505") {
    throw createHttpError("A user with this email already exists.", 409);
  }

  if (isStructuredError(error) && error.code === "RUNTIME.NO_ROWS") {
    throw createHttpError("User not found.", 404);
  }

  throw error;
}

export async function listUsers(): Promise<UserRow[]> {
  return getDb()
    .orm.public.User.select("id", "name", "email", "createdAt", "updatedAt")
    .orderBy((user) => user.createdAt.desc())
    .all();
}

export async function getUserById(rawId: unknown): Promise<UserRow> {
  const id = parseUserId(rawId);
  const user = await getDb().orm.public.User.first({ id });

  if (!user) {
    throw createHttpError("User not found.", 404);
  }

  return user;
}

export async function createUser(payload: unknown): Promise<UserRow> {
  if (!isPlainObject(payload)) {
    throw createHttpError("Request body must be a JSON object.", 400);
  }

  const name = validateName(payload.name);
  const email = validateEmail(payload.email);

  try {
    return await getDb().orm.public.User.create({ name, email });
  } catch (error) {
    handlePrismaError(error);
  }
}

export async function updateUser(
  rawId: unknown,
  payload: unknown
): Promise<UserRow> {
  const id = parseUserId(rawId);

  if (!isPlainObject(payload)) {
    throw createHttpError("Request body must be a JSON object.", 400);
  }

  const data: { name?: string; email?: string } = {};

  if (Object.hasOwn(payload, "name")) {
    data.name = validateName(payload.name);
  }

  if (Object.hasOwn(payload, "email")) {
    data.email = validateEmail(payload.email);
  }

  if (Object.keys(data).length === 0) {
    throw createHttpError(
      "Provide at least one field to update (name or email).",
      400
    );
  }

  try {
    const updated = await getDb()
      .orm.public.User.where({ id })
      .updateFirst(data);

    if (!updated) {
      throw createHttpError("User not found.", 404);
    }

    return updated;
  } catch (error) {
    handlePrismaError(error);
  }
}

export async function deleteUser(
  rawId: unknown
): Promise<{ id: number; deleted: true }> {
  const id = parseUserId(rawId);

  try {
    const deletedCount = await getDb()
      .orm.public.User.where({ id })
      .deleteAndCount();

    if (deletedCount === 0) {
      throw createHttpError("User not found.", 404);
    }

    return { id, deleted: true };
  } catch (error) {
    handlePrismaError(error);
  }
}

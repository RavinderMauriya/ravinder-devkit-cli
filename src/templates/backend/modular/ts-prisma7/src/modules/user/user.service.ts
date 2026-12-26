import { getPrisma } from "../../config/database.js";
import { Prisma, type User } from "../../generated/prisma/client.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface HttpStatusError extends Error {
  statusCode: number;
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

function isKnownRequestError(error: unknown, code: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}

export async function listUsers(): Promise<User[]> {
  return getPrisma().user.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

export async function getUserById(rawId: unknown): Promise<User> {
  const id = parseUserId(rawId);
  const user = await getPrisma().user.findUnique({ where: { id } });

  if (!user) {
    throw createHttpError("User not found.", 404);
  }

  return user;
}

export async function createUser(payload: unknown): Promise<User> {
  if (!isPlainObject(payload)) {
    throw createHttpError("Request body must be a JSON object.", 400);
  }

  const name = validateName(payload.name);
  const email = validateEmail(payload.email);

  try {
    return await getPrisma().user.create({
      data: { name, email },
    });
  } catch (error) {
    if (isKnownRequestError(error, "P2002")) {
      throw createHttpError("A user with this email already exists.", 409);
    }

    throw error;
  }
}

export async function updateUser(
  rawId: unknown,
  payload: unknown
): Promise<User> {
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
    return await getPrisma().user.update({
      where: { id },
      data,
    });
  } catch (error) {
    if (isKnownRequestError(error, "P2025")) {
      throw createHttpError("User not found.", 404);
    }

    if (isKnownRequestError(error, "P2002")) {
      throw createHttpError("A user with this email already exists.", 409);
    }

    throw error;
  }
}

export async function deleteUser(
  rawId: unknown
): Promise<{ id: number; deleted: true }> {
  const id = parseUserId(rawId);

  try {
    const deleted = await getPrisma().user.delete({
      where: { id },
    });
    return { id: deleted.id, deleted: true };
  } catch (error) {
    if (isKnownRequestError(error, "P2025")) {
      throw createHttpError("User not found.", 404);
    }

    throw error;
  }
}

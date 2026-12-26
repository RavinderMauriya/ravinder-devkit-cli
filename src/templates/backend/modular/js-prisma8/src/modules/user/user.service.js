import { isStructuredError } from "@prisma/orm-postgres/runtime";
import { getDb } from "../../config/database.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseUserId(rawId) {
  if (typeof rawId !== "string" || !/^\d+$/.test(rawId.trim())) {
    throw createHttpError("User id must be a positive integer.", 400);
  }

  const id = Number(rawId.trim());
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw createHttpError("User id must be a positive integer.", 400);
  }

  return id;
}

function validateName(name) {
  if (typeof name !== "string" || name.trim().length === 0) {
    throw createHttpError("Name must be a non-empty string.", 400);
  }

  return name.trim();
}

function validateEmail(email) {
  if (typeof email !== "string") {
    throw createHttpError("A valid email address is required.", 400);
  }

  const normalized = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) {
    throw createHttpError("A valid email address is required.", 400);
  }

  return normalized;
}

function handlePrismaError(error) {
  if (error?.sqlState === "23505" || error?.cause?.code === "23505") {
    throw createHttpError("A user with this email already exists.", 409);
  }

  if (isStructuredError(error) && error.code === "RUNTIME.NO_ROWS") {
    throw createHttpError("User not found.", 404);
  }

  throw error;
}

export async function listUsers() {
  return getDb()
    .orm.public.User.select("id", "name", "email", "createdAt", "updatedAt")
    .orderBy((user) => user.createdAt.desc())
    .all();
}

export async function getUserById(rawId) {
  const id = parseUserId(rawId);
  const user = await getDb().orm.public.User.first({ id });

  if (!user) {
    throw createHttpError("User not found.", 404);
  }

  return user;
}

export async function createUser(payload) {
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

export async function updateUser(rawId, payload) {
  const id = parseUserId(rawId);

  if (!isPlainObject(payload)) {
    throw createHttpError("Request body must be a JSON object.", 400);
  }

  const data = {};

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

export async function deleteUser(rawId) {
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

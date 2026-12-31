import mongoose from "mongoose";
import { User } from "../models/user.model.js";
import { AppError } from "../utils/AppError.js";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseUserId(rawId: unknown): string {
  if (typeof rawId !== "string" || !mongoose.isValidObjectId(rawId)) {
    throw new AppError("Invalid user id.", 400);
  }

  return rawId;
}

export async function listUsers() {
  return User.find().sort({ createdAt: -1 }).lean();
}

export async function getUserById(rawId: unknown) {
  const id = parseUserId(rawId);

  const user = await User.findById(id).lean();
  if (!user) {
    throw new AppError("User not found.", 404);
  }

  return user;
}

export async function createUser(payload: unknown) {
  if (!isPlainObject(payload)) {
    throw new AppError("Request body must be a JSON object.", 400);
  }

  const { name, email } = payload;
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    name.trim().length === 0 ||
    email.trim().length === 0
  ) {
    throw new AppError("Both name and email must be non-empty strings.", 400);
  }

  return User.create({ name, email });
}

export async function updateUser(rawId: unknown, payload: unknown) {
  const id = parseUserId(rawId);

  if (!isPlainObject(payload)) {
    throw new AppError("Request body must be a JSON object.", 400);
  }

  const updates: { name?: string; email?: string } = {};

  if (Object.hasOwn(payload, "name")) {
    if (typeof payload.name !== "string" || payload.name.trim().length === 0) {
      throw new AppError("Name must be a non-empty string.", 400);
    }
    updates.name = payload.name;
  }

  if (Object.hasOwn(payload, "email")) {
    if (
      typeof payload.email !== "string" ||
      payload.email.trim().length === 0
    ) {
      throw new AppError("Email must be a non-empty string.", 400);
    }
    updates.email = payload.email;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(
      "Provide at least one field to update (name or email).",
      400
    );
  }

  const user = await User.findByIdAndUpdate(id, updates, {
    returnDocument: "after",
    runValidators: true,
  }).lean();

  if (!user) {
    throw new AppError("User not found.", 404);
  }

  return user;
}

export async function deleteUser(
  rawId: unknown
): Promise<{ id: string; deleted: true }> {
  const id = parseUserId(rawId);

  const user = await User.findByIdAndDelete(id).lean();
  if (!user) {
    throw new AppError("User not found.", 404);
  }

  return { id: String(user._id), deleted: true };
}
import mongoose from "mongoose";
import { User } from "../models/user.model.js";
import { AppError } from "../utils/AppError.js";

export async function listUsers() {
  return User.find().sort({ createdAt: -1 }).lean();
}

export async function getUserById(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid user id.", 400);
  }

  const user = await User.findById(id).lean();
  if (!user) {
    throw new AppError("User not found.", 404);
  }

  return user;
}

export async function createUser({ name, email }) {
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

export async function updateUser(id, payload) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid user id.", 400);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new AppError("Request body must be a JSON object.", 400);
  }

  const updates = {};

  if (Object.hasOwn(payload, "name")) {
    if (typeof payload.name !== "string" || payload.name.trim().length === 0) {
      throw new AppError("Name must be a non-empty string.", 400);
    }
    updates.name = payload.name;
  }

  if (Object.hasOwn(payload, "email")) {
    if (typeof payload.email !== "string" || payload.email.trim().length === 0) {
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
    new: true,
    runValidators: true,
  }).lean();

  if (!user) {
    throw new AppError("User not found.", 404);
  }

  return user;
}

export async function deleteUser(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid user id.", 400);
  }

  const user = await User.findByIdAndDelete(id).lean();
  if (!user) {
    throw new AppError("User not found.", 404);
  }

  return { id: String(user._id), deleted: true };
}

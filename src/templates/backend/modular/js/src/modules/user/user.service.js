import mongoose from "mongoose";
import { User } from "./user.model.js";

export async function listUsers() {
  return User.find().sort({ createdAt: -1 }).lean();
}

export async function getUserById(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw Object.assign(new Error("Invalid user id."), { statusCode: 400 });
  }

  const user = await User.findById(id).lean();
  if (!user) {
    throw Object.assign(new Error("User not found."), { statusCode: 404 });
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
    throw Object.assign(
      new Error("Both name and email must be non-empty strings."),
      { statusCode: 400 }
    );
  }

  return User.create({ name, email });
}

export async function updateUser(id, payload) {
  if (!mongoose.isValidObjectId(id)) {
    throw Object.assign(new Error("Invalid user id."), { statusCode: 400 });
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw Object.assign(new Error("Request body must be a JSON object."), {
      statusCode: 400,
    });
  }

  const updates = {};

  if (Object.hasOwn(payload, "name")) {
    if (typeof payload.name !== "string" || payload.name.trim().length === 0) {
      throw Object.assign(new Error("Name must be a non-empty string."), {
        statusCode: 400,
      });
    }
    updates.name = payload.name;
  }

  if (Object.hasOwn(payload, "email")) {
    if (typeof payload.email !== "string" || payload.email.trim().length === 0) {
      throw Object.assign(new Error("Email must be a non-empty string."), {
        statusCode: 400,
      });
    }
    updates.email = payload.email;
  }

  if (Object.keys(updates).length === 0) {
    throw Object.assign(
      new Error("Provide at least one field to update (name or email)."),
      { statusCode: 400 }
    );
  }

  const user = await User.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  }).lean();

  if (!user) {
    throw Object.assign(new Error("User not found."), { statusCode: 404 });
  }

  return user;
}

export async function deleteUser(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw Object.assign(new Error("Invalid user id."), { statusCode: 400 });
  }

  const user = await User.findByIdAndDelete(id).lean();
  if (!user) {
    throw Object.assign(new Error("User not found."), { statusCode: 404 });
  }

  return { id: String(user._id), deleted: true };
}

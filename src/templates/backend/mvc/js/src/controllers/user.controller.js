import * as userService from "../services/user.service.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const getUsers = asyncHandler(async (_req, res) => {
  const users = await userService.listUsers();
  res.status(200).json({
    status: "ok",
    data: users,
  });
});

export const getUser = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.params.id);
  res.status(200).json({
    status: "ok",
    data: user,
  });
});

export const createUser = asyncHandler(async (req, res) => {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    throw new AppError("Request body must be a JSON object.", 400);
  }

  const { name, email } = req.body;
  const user = await userService.createUser({ name, email });
  res.status(201).json({
    status: "ok",
    data: user,
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    throw new AppError("Request body must be a JSON object.", 400);
  }

  const user = await userService.updateUser(req.params.id, req.body);
  res.status(200).json({
    status: "ok",
    data: user,
  });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const user = await userService.deleteUser(req.params.id);
  res.status(200).json({
    status: "ok",
    data: user,
  });
});

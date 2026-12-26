import {
  getLivenessStatus,
  getReadinessStatus,
} from "../services/health.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export function getLive(_req, res) {
  res.status(200).json(getLivenessStatus());
}

export const getHealth = asyncHandler(async (_req, res) => {
  const health = await getReadinessStatus();
  const statusCode = health.database.connected ? 200 : 503;
  res.status(statusCode).json(health);
});

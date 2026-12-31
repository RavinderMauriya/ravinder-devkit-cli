import type { Request, Response } from "express";
import {
  getHealthStatus,
  getLivenessStatus,
} from "../services/health.service.js";

export function getHealth(_req: Request, res: Response): void {
  const health = getHealthStatus();
  const statusCode = health.database.connected ? 200 : 503;
  res.status(statusCode).json(health);
}

export function getLiveness(_req: Request, res: Response): void {
  res.status(200).json(getLivenessStatus());
}
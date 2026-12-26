import type { NextFunction, Request, Response } from "express";

export default function requestLogger(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  console.log("URL:", req.originalUrl);
  console.log("Method:", req.method);
  console.log("Body:", req.body);

  next();
}

import dotenv from "dotenv";
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import type { Server } from "node:http";
import { connectDB, disconnectDB, pingDB } from "./config/database.js";
import requestLogger from "./middlewares/logger.js";
import userRoutes from "./modules/user/user.routes.js";

const dotenvResult = dotenv.config();
if (
  dotenvResult.error &&
  (dotenvResult.error as NodeJS.ErrnoException).code !== "ENOENT"
) {
  throw dotenvResult.error;
}

interface HttpErrorLike {
  statusCode?: unknown;
  status?: unknown;
  type?: unknown;
  message?: unknown;
}

function parsePort(rawPort = "5000"): number {
  const normalized = String(rawPort).trim();
  if (!/^\d+$/.test(normalized)) {
    throw new Error(`Invalid PORT "${rawPort}". Expected an integer 1..65535.`);
  }

  const port = Number(normalized);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT "${rawPort}". Expected an integer 1..65535.`);
  }

  return port;
}

function createApp({ isProduction }: { isProduction: boolean }): Express {
  const app = express();

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(requestLogger);

  app.get("/api/health/live", (_req: Request, res: Response) => {
    res.status(200).json({
      status: "ok",
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get(
    "/api/health",
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const connected = await pingDB();
        const dbStatus = connected ? "connected" : "disconnected";
        const statusCode = connected ? 200 : 503;

        res.status(statusCode).json({
          status: connected ? "ok" : "degraded",
          uptimeSeconds: Math.floor(process.uptime()),
          timestamp: new Date().toISOString(),
          database: {
            status: dbStatus,
            connected,
          },
        });
      } catch (error) {
        next(error);
      }
    }
  );

  app.use("/api/users", userRoutes);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      status: "error",
      message: "Route not found.",
    });
  });

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      return next(err);
    }

    const errorObj = (
      typeof err === "object" && err !== null ? err : {}
    ) as HttpErrorLike;

    if (errorObj.type === "entity.parse.failed") {
      return res.status(400).json({
        status: "error",
        message: "Invalid JSON request body.",
      });
    }

    const rawStatus =
      typeof errorObj.statusCode === "number" &&
      Number.isInteger(errorObj.statusCode)
        ? errorObj.statusCode
        : typeof errorObj.status === "number" &&
            Number.isInteger(errorObj.status)
          ? errorObj.status
          : 500;
    const statusCode = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;

    if (statusCode >= 500) {
      console.error(err);
    }

    const errorMessage =
      typeof errorObj.message === "string" && errorObj.message.length > 0
        ? errorObj.message
        : "Internal server error.";
    const message =
      statusCode >= 500 && isProduction ? "Internal server error." : errorMessage;

    return res.status(statusCode).json({
      status: "error",
      message,
    });
  });

  return app;
}

function listenAsync(app: Express, port: number): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => resolve(server));
    server.once("error", reject);
  });
}

async function startServer(): Promise<void> {
  const port = parsePort(process.env.PORT ?? "5000");
  const nodeEnv = (process.env.NODE_ENV || "development").trim().toLowerCase();
  const isProduction = nodeEnv === "production";
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl || databaseUrl.trim().length === 0) {
    throw new Error(
      "Missing DATABASE_URL environment variable. Check your .env file."
    );
  }

  await connectDB(databaseUrl);

  const app = createApp({ isProduction });
  const server = await listenAsync(app, port);
  console.log(`Server listening on http://localhost:${port}`);

  let shuttingDown = false;
  async function shutdown(signal: string): Promise<void> {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    console.log(`Received ${signal}. Closing server...`);

    let exitCode = 0;
    try {
      await new Promise<void>((resolve, reject) => {
        server.close((closeErr) => (closeErr ? reject(closeErr) : resolve()));
      });
    } catch (error) {
      console.error("Error while closing HTTP server:", error);
      exitCode = 1;
    }

    try {
      await disconnectDB();
    } catch (error) {
      console.error("Error while disconnecting PostgreSQL client:", error);
      exitCode = 1;
    }

    process.exit(exitCode);
  }

  process.once("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
}

startServer().catch(async (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});

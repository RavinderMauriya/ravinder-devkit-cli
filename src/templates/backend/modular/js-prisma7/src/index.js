import dotenv from "dotenv";
import express from "express";
import { connectDB, disconnectDB, pingDB } from "./config/database.js";
import requestLogger from "./middlewares/logger.js";
import userRoutes from "./modules/user/user.routes.js";

const dotenvResult = dotenv.config();
if (dotenvResult.error && dotenvResult.error.code !== "ENOENT") {
  throw dotenvResult.error;
}

function parsePort(rawPort = "5000") {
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

function createApp({ isProduction }) {
  const app = express();

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(requestLogger);

  app.get("/api/health/live", (_req, res) => {
    res.status(200).json({
      status: "ok",
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/api/health", async (_req, res, next) => {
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
  });

  app.use("/api/users", userRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      status: "error",
      message: "Route not found.",
    });
  });

  app.use((err, _req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }

    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({
        status: "error",
        message: "Invalid JSON request body.",
      });
    }

    const rawStatus = Number.isInteger(err?.statusCode)
      ? err.statusCode
      : Number.isInteger(err?.status)
        ? err.status
        : 500;
    const statusCode = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;

    if (statusCode >= 500) {
      console.error(err);
    }

    const message =
      statusCode >= 500 && isProduction
        ? "Internal server error."
        : err?.message || "Internal server error.";

    return res.status(statusCode).json({
      status: "error",
      message,
    });
  });

  return app;
}

function listenAsync(app, port) {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => resolve(server));
    server.once("error", reject);
  });
}

async function startServer() {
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
  async function shutdown(signal) {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    console.log(`Received ${signal}. Closing server...`);

    let exitCode = 0;
    try {
      await new Promise((resolve, reject) => {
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

startServer().catch(async (error) => {
  console.error(error?.message || error);
  await disconnectDB().catch(() => {});
  process.exit(1);
});

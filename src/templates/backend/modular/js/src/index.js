import dotenv from "dotenv";
import express from "express";
import {
  connectDB,
  disconnectDB,
  getDatabaseStatus,
} from "./config/database.js";
import requestLogger from "./middlewares/logger.js";
import userRoutes from "./modules/user/user.routes.js";

function parsePort(rawPort) {
  if (rawPort === undefined || rawPort.trim() === "") {
    return 5000;
  }

  const trimmed = rawPort.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(
      `Invalid PORT value "${rawPort}". Expected an integer between 1 and 65535.`
    );
  }

  const port = Number(trimmed);
  if (port < 1 || port > 65535) {
    throw new Error(
      `Invalid PORT value "${rawPort}". Expected an integer between 1 and 65535.`
    );
  }

  return port;
}

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

// Inline system health endpoints
app.get("/api/health/live", (_req, res) => {
  res.status(200).json({
    status: "ok",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/health", (_req, res) => {
  const database = getDatabaseStatus();
  const statusCode = database.connected ? 200 : 503;

  res.status(statusCode).json({
    status: database.connected ? "ok" : "degraded",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      status: database.status,
      connected: database.connected,
    },
  });
});

// Feature modules
app.use("/api/users", userRoutes);

// Inline 404 handler for unmatched routes
app.use((_req, _res, next) => {
  const error = new Error("Route not found.");
  error.statusCode = 404;
  next(error);
});

// Inline centralized error handler
app.use((err, _req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const isProduction =
    process.env.NODE_ENV?.trim().toLowerCase() === "production";

  let statusCode = 500;
  let message =
    err instanceof Error && err.message ? err.message : "Internal server error.";

  if (err?.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON request body.";
  } else if (err?.name === "ValidationError" && err.errors) {
    statusCode = 400;
    const details = Object.values(err.errors)
      .map((item) => item?.message)
      .filter(Boolean);
    message = details.join("; ") || "Validation failed.";
  } else if (err?.name === "CastError") {
    statusCode = 400;
    message = `Invalid value for field "${err.path ?? "unknown"}".`;
  } else if (err?.code === 11000) {
    statusCode = 409;
    message = "Duplicate value violates a unique constraint.";
  } else if (
    Number.isInteger(err?.statusCode) &&
    err.statusCode >= 400 &&
    err.statusCode <= 599
  ) {
    statusCode = err.statusCode;
  }

  if (statusCode >= 500) {
    const logMessage = err instanceof Error ? err.message : String(err);
    console.error(`[error] ${logMessage}`);
    if (!isProduction && err instanceof Error && err.stack) {
      console.error(err.stack);
    }
    if (isProduction) {
      message = "Internal server error.";
    }
  }

  return res.status(statusCode).json({
    status: "error",
    message,
  });
});

function listenAsync(expressApp, port) {
  return new Promise((resolve, reject) => {
    const server = expressApp.listen(port, () => {
      server.removeListener("error", reject);
      resolve(server);
    });
    server.once("error", reject);
  });
}

async function shutdown(signal, server) {
  console.log(`[server] Received ${signal}. Shutting down gracefully...`);
  let shutdownFailed = false;

  try {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  } catch (error) {
    shutdownFailed = true;
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[server] HTTP server close error: ${message}`);
  }

  try {
    await disconnectDB();
  } catch (error) {
    shutdownFailed = true;
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[server] Database disconnect error: ${message}`);
  }

  process.exitCode = shutdownFailed ? 1 : 0;
}

async function startServer() {
  try {
    const envResult = dotenv.config();
    if (
      envResult.error &&
      typeof envResult.error === "object" &&
      envResult.error.code !== "ENOENT"
    ) {
      throw new Error(`Failed to load .env file: ${envResult.error.message}`);
    }

    const nodeEnv = process.env.NODE_ENV?.trim() || "development";
    const port = parsePort(process.env.PORT);
    const mongoUri = process.env.MONGODB_URI?.trim();

    if (!mongoUri) {
      throw new Error(
        "Missing required environment variable MONGODB_URI. Check your .env file and set a valid MongoDB URI."
      );
    }

    // Connect to MongoDB before opening the HTTP listener (fail-fast startup).
    await connectDB(mongoUri);

    const server = await listenAsync(app, port);
    console.log(`[server] Listening on http://localhost:${port} (${nodeEnv})`);
    console.log(`[server] Health endpoint: http://localhost:${port}/api/health`);

    let shuttingDown = false;
    const handleSignal = (signal) => {
      if (shuttingDown) {
        return;
      }
      shuttingDown = true;
      void shutdown(signal, server);
    };

    process.once("SIGINT", () => handleSignal("SIGINT"));
    process.once("SIGTERM", () => handleSignal("SIGTERM"));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[startup] ${message}`);
    try {
      await disconnectDB();
    } catch (cleanupError) {
      const cleanupMessage =
        cleanupError instanceof Error ? cleanupError.message : String(cleanupError);
      console.error(`[startup] Database cleanup failed: ${cleanupMessage}`);
    }
    process.exitCode = 1;
  }
}

startServer();

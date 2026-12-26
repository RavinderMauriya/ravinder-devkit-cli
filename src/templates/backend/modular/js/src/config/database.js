import mongoose from "mongoose";

const CONNECTION_STATES = Object.freeze({
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
});

function redactUriCredentials(message) {
  return message.replace(/(mongodb(?:\+srv)?:\/\/)[^@\s]+@/gi, "$1***@");
}

/**
 * Read live Mongoose connection state (connected is true only when readyState === 1).
 *
 * @returns {{ readyState: number, status: string, connected: boolean }}
 */
export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    readyState,
    status: CONNECTION_STATES[readyState] ?? "unknown",
    connected: readyState === 1,
  };
}

/**
 * Connect to MongoDB via Mongoose and redact credentials from error messages.
 *
 * @param {string} mongoUri
 * @returns {Promise<void>}
 */
export async function connectDB(mongoUri) {
  if (typeof mongoUri !== "string" || mongoUri.trim().length === 0) {
    throw new Error(
      "Cannot connect to MongoDB: MONGODB_URI must be a non-empty string."
    );
  }

  try {
    await mongoose.connect(mongoUri);
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`MongoDB connection failed: ${redactUriCredentials(rawMessage)}`);
  }
}

/**
 * Close the active Mongoose connection if open.
 *
 * @returns {Promise<void>}
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

import { CliError } from "./errors.js";

const MAX_PROJECT_NAME_LENGTH = 214;
const PROJECT_NAME_PATTERN = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;
const RESERVED_PROJECT_NAMES = new Set([
  "node_modules",
  ".git",
  ".env",
  "src",
  "dist",
]);

const WINDOWS_RESERVED_NAMES = new Set([
  "CON",
  "PRN",
  "AUX",
  "NUL",
  "COM1",
  "COM2",
  "COM3",
  "COM4",
  "COM5",
  "COM6",
  "COM7",
  "COM8",
  "COM9",
  "LPT1",
  "LPT2",
  "LPT3",
  "LPT4",
  "LPT5",
  "LPT6",
  "LPT7",
  "LPT8",
  "LPT9",
]);

/**
 * Validate a project name for safe directory creation and npm package naming.
 *
 * @param {string} rawName
 * @returns {string}
 */
export function validateProjectName(rawName) {
  if (typeof rawName !== "string" || rawName.trim().length === 0) {
    throw new CliError("Project name cannot be empty.", {
      hint: "Use lowercase letters, numbers, hyphens, or underscores (for example: my-app).",
    });
  }

  if (CONTROL_CHAR_PATTERN.test(rawName)) {
    throw new CliError("Project name contains unsupported control characters.", {
      hint: "Use only printable lowercase letters, numbers, hyphens, or underscores.",
    });
  }

  if (
    rawName === "." ||
    rawName === ".." ||
    rawName.includes("..") ||
    /[\\/:]/.test(rawName)
  ) {
    throw new CliError(
      `Invalid project name "${rawName}". Project name must be a single folder name, not a path.`,
      {
        hint: 'Do not include "/", "\\", ":", or ".." in the project name.',
      }
    );
  }

  if (/\s/.test(rawName)) {
    throw new CliError(
      `Invalid project name "${rawName}". Project name cannot contain spaces or whitespace.`,
      {
        hint: "Use hyphens instead of spaces (for example: my-app).",
      }
    );
  }

  if (rawName.length > MAX_PROJECT_NAME_LENGTH) {
    throw new CliError(
      `Project name is too long (${rawName.length} characters). Maximum allowed is ${MAX_PROJECT_NAME_LENGTH}.`
    );
  }

  const baseSegment = rawName.split(".")[0].toUpperCase();
  if (WINDOWS_RESERVED_NAMES.has(baseSegment)) {
    throw new CliError(
      `Invalid project name "${rawName}". "${baseSegment}" is a reserved operating system name.`,
      {
        hint: "Choose a different project name (for example: my-app).",
      }
    );
  }

  if (/[A-Z]/.test(rawName)) {
    throw new CliError(
      `Invalid project name "${rawName}". Project name must be lowercase.`,
      {
        hint: `Try "${rawName.toLowerCase()}" or another lowercase name.`,
      }
    );
  }

  if (RESERVED_PROJECT_NAMES.has(rawName)) {
    throw new CliError(
      `Invalid project name "${rawName}". "${rawName}" is a reserved project directory or file name.`,
      {
        hint: "Choose a different project name (for example: my-app).",
      }
    );
  }

  if (!PROJECT_NAME_PATTERN.test(rawName)) {
    throw new CliError(
      `Invalid project name "${rawName}".`,
      {
        hint: "Use lowercase letters, numbers, hyphens (-), underscores (_), or single dots (.), starting and ending with a letter or number.",
      }
    );
  }

  return rawName;
}

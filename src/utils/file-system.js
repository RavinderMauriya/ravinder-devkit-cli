import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CliError } from "./errors.js";

const PACKAGE_JSON_PATH = fileURLToPath(
  new URL("../../package.json", import.meta.url)
);

/**
 * Read package name and version from package.json.
 *
 * @returns {Promise<{ name: string, version: string }>}
 */
export async function readPackageMetadata() {
  let raw;
  try {
    raw = await fs.readFile(PACKAGE_JSON_PATH, "utf8");
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new CliError(`Unable to read CLI package metadata: ${reason}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new CliError(`Invalid package.json metadata: ${reason}`);
  }

  if (
    typeof parsed?.name !== "string" ||
    parsed.name.length === 0 ||
    typeof parsed?.version !== "string" ||
    parsed.version.length === 0
  ) {
    throw new CliError("CLI package.json is missing valid name or version fields.");
  }

  return {
    name: parsed.name,
    version: parsed.version,
  };
}

/**
 * Resolve a target directory inside baseDir and confirm no path traversal occurs.
 *
 * @param {string} baseDir
 * @param {string} projectName
 * @returns {{ baseDir: string, targetDir: string }}
 */
export function resolveSafeDestination(baseDir, projectName) {
  if (typeof baseDir !== "string" || baseDir.trim().length === 0) {
    throw new CliError("Working directory path cannot be empty.");
  }

  const resolvedBase = path.resolve(baseDir);
  const targetDir = path.resolve(resolvedBase, projectName);
  const relative = path.relative(resolvedBase, targetDir);

  if (
    !relative ||
    relative === "." ||
    relative === ".." ||
    relative.startsWith(`..${path.sep}`) ||
    relative.startsWith("../") ||
    path.isAbsolute(relative) ||
    relative.includes("/") ||
    relative.includes("\\") ||
    relative !== projectName
  ) {
    throw new CliError(
      `Refusing unsafe destination path "${targetDir}" outside "${resolvedBase}".`,
      {
        hint: "Provide a simple project folder name inside the current directory.",
      }
    );
  }

  return {
    baseDir: resolvedBase,
    targetDir,
  };
}

/**
 * Verify that resolvedBase exists and is a directory.
 *
 * @param {string} resolvedBase
 * @returns {Promise<void>}
 */
async function ensureBaseDirectoryExists(resolvedBase) {
  let baseStats;
  try {
    baseStats = await fs.stat(resolvedBase);
  } catch (error) {
    if (error && typeof error === "object" && error.code === "ENOENT") {
      throw new CliError(`Working directory "${resolvedBase}" does not exist.`, {
        hint: "Run the command from an existing directory.",
      });
    }
    const reason = error instanceof Error ? error.message : String(error);
    throw new CliError(
      `Unable to inspect working directory "${resolvedBase}": ${reason}`
    );
  }

  if (!baseStats.isDirectory()) {
    throw new CliError(
      `Working directory "${resolvedBase}" is not a directory.`,
      {
        hint: "Run the command from a valid directory.",
      }
    );
  }
}

/**
 * Inspect whether targetDir exists, is a symlink, or is an empty directory.
 * Uses lstat() so symbolic links and dangling symlinks are detected directly.
 *
 * @param {string} targetDir
 * @returns {Promise<{ exists: boolean, isDirectory: boolean, isEmpty: boolean, isSymbolicLink: boolean }>}
 */
export async function inspectDestination(targetDir) {
  let stats;
  try {
    stats = await fs.lstat(targetDir);
  } catch (error) {
    if (error && typeof error === "object" && error.code === "ENOENT") {
      return {
        exists: false,
        isDirectory: false,
        isEmpty: true,
        isSymbolicLink: false,
      };
    }
    const reason = error instanceof Error ? error.message : String(error);
    throw new CliError(`Unable to inspect destination "${targetDir}": ${reason}`);
  }

  if (stats.isSymbolicLink()) {
    return {
      exists: true,
      isDirectory: false,
      isEmpty: false,
      isSymbolicLink: true,
    };
  }

  if (!stats.isDirectory()) {
    return {
      exists: true,
      isDirectory: false,
      isEmpty: false,
      isSymbolicLink: false,
    };
  }

  try {
    const entries = await fs.readdir(targetDir);
    return {
      exists: true,
      isDirectory: true,
      isEmpty: entries.length === 0,
      isSymbolicLink: false,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new CliError(`Unable to read directory "${targetDir}": ${reason}`);
  }
}

/**
 * Resolve a safe destination path and reject symlinks, files, or non-empty directories.
 *
 * @param {string} baseDir
 * @param {string} projectName
 * @returns {Promise<{ baseDir: string, targetDir: string, exists: boolean, isEmpty: boolean }>}
 */
export async function ensureSafeDestination(baseDir, projectName) {
  const { baseDir: resolvedBase, targetDir } = resolveSafeDestination(
    baseDir,
    projectName
  );
  await ensureBaseDirectoryExists(resolvedBase);

  const status = await inspectDestination(targetDir);

  if (status.isSymbolicLink) {
    throw new CliError(
      `Refusing destination "${targetDir}" because it is a symbolic link.`,
      {
        hint: "Choose a different project name or remove the symbolic link.",
      }
    );
  }

  if (status.exists && !status.isDirectory) {
    throw new CliError(
      `Cannot use "${targetDir}" because a file with that name already exists.`,
      {
        hint: "Choose a different project name.",
      }
    );
  }

  if (status.exists && !status.isEmpty) {
    throw new CliError(
      `Target directory "${targetDir}" already exists and is not empty.`,
      {
        hint: "Choose a different project name or target an empty directory.",
      }
    );
  }

  return {
    baseDir: resolvedBase,
    targetDir,
    exists: status.exists,
    isEmpty: status.isEmpty,
  };
}

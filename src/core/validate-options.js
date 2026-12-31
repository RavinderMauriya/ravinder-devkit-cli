import { compatibility } from "../config/compatibility.js";
import { CliError } from "../utils/errors.js";
import { ensureSafeDestination } from "../utils/file-system.js";
import { validateProjectName } from "../utils/naming.js";

export const PROJECT_TYPES = Object.freeze({
  frontend: {
    name: "frontend",
    status: "phase6b_ready",
    summary:
      "React + Vite MVC & Modular application (JavaScript and TypeScript, optional Tailwind CSS, Redux Toolkit, React Router, and Axios)",
  },
  backend: {
    name: "backend",
    status: "phase3_ready",
    summary:
      "Express MVC & Modular API server (Mongoose + MongoDB, Prisma 7/8 + PostgreSQL)",
  },
  fullstack: {
    name: "fullstack",
    status: "phase7_ready",
    summary: "React + Vite frontend and Express backend in one repository",
  },
});

const SUPPORTED_BACKEND_OPTIONS = Object.freeze({
  architecture: ["mvc", "modular"],
  language: ["javascript", "typescript"],
  orm: ["mongoose", "prisma"],
  prismaVersion: ["7", "8"],
  database: ["mongodb", "postgresql"],
});

const SUPPORTED_FRONTEND_OPTIONS = Object.freeze({
  architecture: ["mvc", "modular"],
  language: ["javascript", "typescript"],
  styling: ["plain", "tailwind"],
  state: ["none", "redux"],
});

function normalizeSupportedEnum(value, supportedValues) {
  if (typeof value !== "string") {
    return value;
  }
  const lower = value.toLowerCase();
  return supportedValues.includes(lower) ? lower : value;
}

const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

/**
 * Parse a Node.js version string strictly into SemVer 2.0.0 components.
 *
 * @param {string} rawVersion
 * @returns {{ major: number, minor: number, patch: number, isPrerelease: boolean }}
 */
export function parseSemverTuple(rawVersion) {
  if (typeof rawVersion !== "string" || rawVersion.trim().length === 0) {
    throw new CliError(`Invalid Node.js version "${String(rawVersion)}".`);
  }

  const normalized = rawVersion.trim().replace(/^v/, "");
  const match = SEMVER_PATTERN.exec(normalized);
  if (!match) {
    throw new CliError(`Invalid Node.js version "${rawVersion}".`);
  }

  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    isPrerelease: Boolean(match[4]),
  };
}

function isAtLeast(version, minMajor, minMinor, minPatch = 0) {
  if (version.major !== minMajor) {
    return version.major > minMajor;
  }
  if (version.minor !== minMinor) {
    return version.minor > minMinor;
  }
  if (version.patch !== minPatch) {
    return version.patch > minPatch;
  }
  // Under SemVer 2.0.0, a prerelease of an exact release version has lower precedence than that release.
  return !version.isPrerelease;
}

/**
 * Validate current Node.js compatibility for the selected ORM and Prisma version.
 *
 * For Mongoose (`>=20.19.0`), direct callers receive strict validation while CLI
 * scaffolding retains Phase 0 Node `>=20.0.0` compatibility inside `validateBackendOptions`.
 *
 * @param {{ orm: string, prismaVersion?: string | null }} options
 * @param {string} [currentNodeVersion]
 */
export function validateNodeCompatibility(
  options,
  currentNodeVersion = process.versions.node
) {
  if (options === null || typeof options !== "object" || Array.isArray(options)) {
    throw new CliError(
      "Node.js compatibility options must be provided as an object."
    );
  }

  const { type = "backend", orm, prismaVersion = null } = options;

  if (type === "frontend") {
    const version = parseSemverTuple(currentNodeVersion);
    const supported =
      (version.major === 20 && isAtLeast(version, 20, 19, 0)) ||
      isAtLeast(version, 22, 12, 0);
    if (!supported) {
      throw new CliError(
        `Node.js ${currentNodeVersion} is unsupported for React + Vite (requires ${compatibility.node.frontendVite8Minimum}).`,
        {
          hint: "Upgrade to Node.js ^20.19.0 or >=22.12.0.",
        }
      );
    }
    return;
  }

  if (type !== "backend") {
    throw new CliError(
      `Unsupported project type "${String(type)}" for Node.js compatibility check.`
    );
  }

  if (typeof orm !== "string" || !SUPPORTED_BACKEND_OPTIONS.orm.includes(orm)) {
    throw new CliError(
      `Unsupported backend ORM "${String(orm)}" for Node.js compatibility check.`,
      {
        hint: "Supported ORMs: mongoose, prisma.",
      }
    );
  }

  const version = parseSemverTuple(currentNodeVersion);

  if (orm === "mongoose") {
    if (prismaVersion !== undefined && prismaVersion !== null) {
      throw new CliError(
        'Option "prismaVersion" cannot be used when checking Mongoose compatibility.',
        {
          hint: 'Omit "prismaVersion" for Mongoose or pass orm="prisma".',
        }
      );
    }

    if (!isAtLeast(version, 20, 19, 0)) {
      throw new CliError(
        `Node.js ${currentNodeVersion} is unsupported for Mongoose backends (requires ${compatibility.node.backendMongooseMinimum}).`,
        {
          hint: "Upgrade to Node.js 20.19.0 or newer before running a Mongoose backend.",
        }
      );
    }
    return;
  }

  if (
    typeof prismaVersion !== "string" ||
    !SUPPORTED_BACKEND_OPTIONS.prismaVersion.includes(prismaVersion)
  ) {
    throw new CliError(
      `Unsupported or missing Prisma version "${String(prismaVersion)}" for Node.js compatibility check.`,
      {
        hint: 'Supported Prisma versions: "7" or "8".',
      }
    );
  }

  if (prismaVersion === "7") {
    const supported =
      (version.major === 20 && isAtLeast(version, 20, 19, 0)) ||
      (version.major === 22 && isAtLeast(version, 22, 12, 0)) ||
      isAtLeast(version, 24, 0, 0);
    if (!supported) {
      throw new CliError(
        `Node.js ${currentNodeVersion} is unsupported for Prisma 7 (requires ${compatibility.node.backendPrisma7Minimum}).`,
        {
          hint: "Switch to Node.js ^20.19.0, ^22.12.0, or >=24.0.0.",
        }
      );
    }
    return;
  }

  const supported =
    (version.major === 22 && isAtLeast(version, 22, 18, 0)) ||
    (version.major === 24 && isAtLeast(version, 24, 11, 0)) ||
    isAtLeast(version, 26, 0, 0);
  if (!supported) {
    throw new CliError(
      `Node.js ${currentNodeVersion} is unsupported for Prisma 8 (requires ${compatibility.node.backendPrisma8Minimum}).`,
      {
        hint: "Upgrade to Node.js ^22.18.0, ^24.11.0, or >=26.0.0, or select Prisma 7 (--prisma-version 7).",
      }
    );
  }
}

/**
 * Validate backend generator options supported in Phase 3.
 *
 * Node.js engine enforcement runs automatically for Prisma 7/8 builds, while Mongoose
 * preserves RDK's Phase 0 Node `>=20.0.0` scaffolding compatibility (`mongoose` generated
 * `package.json` still declares `>=20.19.0`).
 *
 * @param {{ architecture?: string, language?: string, orm?: string, prismaVersion?: string | null, database?: string, requirePrismaVersion?: boolean, nodeVersion?: string | null }} [options]
 * @returns {{ architecture: string, language: string, orm: string, prismaVersion: string | null, database: string }}
 */
export function validateBackendOptions(options = {}) {
  if (options === null || typeof options !== "object" || Array.isArray(options)) {
    throw new CliError("Backend options must be provided as an object.");
  }

  const {
    architecture: rawArchitecture = "mvc",
    language: rawLanguage = "javascript",
    orm: rawOrm,
    prismaVersion,
    database: rawDatabase,
    requirePrismaVersion = true,
    nodeVersion = process.versions.node,
  } = options;

  const architecture = normalizeSupportedEnum(
    rawArchitecture,
    SUPPORTED_BACKEND_OPTIONS.architecture
  );
  const language = normalizeSupportedEnum(
    rawLanguage,
    SUPPORTED_BACKEND_OPTIONS.language
  );
  const explicitOrm =
    rawOrm === undefined
      ? undefined
      : normalizeSupportedEnum(rawOrm, SUPPORTED_BACKEND_OPTIONS.orm);
  const database =
    rawDatabase === undefined
      ? undefined
      : normalizeSupportedEnum(rawDatabase, SUPPORTED_BACKEND_OPTIONS.database);
  const orm =
    explicitOrm ??
    (database === "postgresql"
      ? "prisma"
      : language === "typescript"
        ? "prisma"
        : "mongoose");

  if (
    typeof architecture !== "string" ||
    !SUPPORTED_BACKEND_OPTIONS.architecture.includes(architecture)
  ) {
    throw new CliError(
      `Unsupported backend architecture "${String(architecture)}".`,
      {
        hint: "Supported architectures: mvc, modular.",
      }
    );
  }

  if (
    typeof language !== "string" ||
    !SUPPORTED_BACKEND_OPTIONS.language.includes(language)
  ) {
    throw new CliError(`Unsupported backend language "${String(language)}".`, {
      hint: "Supported languages: javascript, typescript.",
    });
  }

  if (typeof orm !== "string" || !SUPPORTED_BACKEND_OPTIONS.orm.includes(orm)) {
    throw new CliError(`Unsupported backend ORM "${String(orm)}".`, {
      hint: "Supported ORMs: mongoose, prisma.",
    });
  }

  if (database !== undefined && typeof database !== "string") {
    throw new CliError(
      `Option "--database" must be a string (received ${typeof database}).`,
      {
        hint: "Supported databases: mongodb (with Mongoose), postgresql (with Prisma).",
      }
    );
  }

  if (database === "mongoose") {
    throw new CliError(
      'Database cannot be "mongoose". Use "--orm mongoose" with database "mongodb".',
      {
        hint: "Supported databases: mongodb (with Mongoose), postgresql (with Prisma).",
      }
    );
  }

  const resolvedDatabase =
    database ?? (orm === "prisma" ? "postgresql" : "mongodb");

  if (!SUPPORTED_BACKEND_OPTIONS.database.includes(resolvedDatabase)) {
    throw new CliError(`Unsupported backend database "${resolvedDatabase}".`, {
      hint: "Supported databases: mongodb (with Mongoose), postgresql (with Prisma).",
    });
  }

  if (orm === "mongoose" && resolvedDatabase !== "mongodb") {
    throw new CliError(
      `ORM "mongoose" only supports database "mongodb" (received "${resolvedDatabase}").`,
      {
        hint: 'Pass "--database mongodb" for Mongoose, or "--orm prisma" for PostgreSQL.',
      }
    );
  }

  if (
    language === "typescript" &&
    explicitOrm === undefined &&
    database === "mongodb"
  ) {
    throw new CliError(
      'Mongoose with TypeScript requires explicit ORM selection ("--orm mongoose").',
      {
        hint: 'Pass "--language typescript --orm mongoose" for MongoDB, or "--orm prisma --prisma-version 7|8" for PostgreSQL.',
      }
    );
  }

  if (orm === "prisma" && resolvedDatabase !== "postgresql") {
    throw new CliError(
      `ORM "prisma" only supports database "postgresql" in this phase (received "${resolvedDatabase}").`,
      {
        hint: 'Pass "--database postgresql" with Prisma, or "--orm mongoose" for MongoDB.',
      }
    );
  }

  let resolvedPrismaVersion = null;

  if (orm === "mongoose") {
    if (prismaVersion !== undefined && prismaVersion !== null) {
      throw new CliError(
        'Option "--prisma-version" cannot be used when ORM is "mongoose".',
        {
          hint: 'Omit "--prisma-version" for Mongoose, or pass "--orm prisma".',
        }
      );
    }
  } else {
    if (prismaVersion === undefined || prismaVersion === null) {
      if (requirePrismaVersion) {
        throw new CliError(
          'Missing Prisma version. Specify "--prisma-version 7" or "--prisma-version 8" when using "--orm prisma".',
          {
            hint: 'Example: "rdk create backend my-api --orm prisma --prisma-version 8 --yes".',
          }
        );
      }
    } else {
      if (typeof prismaVersion !== "string") {
        throw new CliError(
          'Option "--prisma-version" must be a string ("7" or "8").',
          {
            hint: 'Supported Prisma versions: "7" or "8".',
          }
        );
      }
      if (!SUPPORTED_BACKEND_OPTIONS.prismaVersion.includes(prismaVersion)) {
        throw new CliError(
          `Unsupported Prisma version "${prismaVersion}".`,
          {
            hint: 'Supported Prisma versions: "7" or "8".',
          }
        );
      }
      resolvedPrismaVersion = prismaVersion;
    }
  }

  if (
    orm === "prisma" &&
    resolvedPrismaVersion !== null &&
    nodeVersion !== null
  ) {
    validateNodeCompatibility(
      { orm, prismaVersion: resolvedPrismaVersion },
      nodeVersion
    );
  }

  return {
    architecture,
    language,
    orm,
    prismaVersion: resolvedPrismaVersion,
    database: resolvedDatabase,
  };
}

/**
 * Validate frontend generator options for React MVC and Modular starters.
 *
 * @param {{ architecture?: string, language?: string, styling?: string, state?: string, router?: boolean, axios?: boolean, nodeVersion?: string | null }} [options]
 * @returns {{ architecture: string, language: string, styling: string, state: string, router: boolean, axios: boolean }}
 */
export function validateFrontendOptions(options = {}) {
  if (options === null || typeof options !== "object" || Array.isArray(options)) {
    throw new CliError("Frontend options must be provided as an object.");
  }

  const {
    architecture: rawArchitecture = "mvc",
    language: rawLanguage = "javascript",
    styling: rawStyling = "plain",
    state: rawState = "none",
    router = false,
    axios = false,
    nodeVersion = process.versions.node,
  } = options;

  const architecture = normalizeSupportedEnum(rawArchitecture, [
    "mvc",
    "modular",
  ]);
  const language = normalizeSupportedEnum(rawLanguage, [
    "javascript",
    "typescript",
  ]);
  const styling = normalizeSupportedEnum(
    rawStyling,
    SUPPORTED_FRONTEND_OPTIONS.styling
  );
  const state = normalizeSupportedEnum(
    rawState,
    SUPPORTED_FRONTEND_OPTIONS.state
  );

  if (
    typeof architecture !== "string" ||
    !SUPPORTED_FRONTEND_OPTIONS.architecture.includes(architecture)
  ) {
    throw new CliError(
      `Unsupported frontend architecture "${String(architecture)}".`,
      {
        hint: 'Supported frontend architectures: "mvc", "modular".',
      }
    );
  }

  if (
    typeof language !== "string" ||
    !SUPPORTED_FRONTEND_OPTIONS.language.includes(language)
  ) {
    throw new CliError(
      `Unsupported frontend language "${String(language)}".`,
      {
        hint: 'Supported frontend languages: "javascript", "typescript".',
      }
    );
  }

  if (
    typeof styling !== "string" ||
    !SUPPORTED_FRONTEND_OPTIONS.styling.includes(styling)
  ) {
    throw new CliError(
      `Unsupported frontend styling "${String(styling)}".`,
      {
        hint: 'Supported frontend styling options: "plain", "tailwind".',
      }
    );
  }

  if (
    typeof state !== "string" ||
    !SUPPORTED_FRONTEND_OPTIONS.state.includes(state)
  ) {
    throw new CliError(
      `Unsupported frontend state "${String(state)}".`,
      {
        hint: 'Supported frontend state options: "none", "redux".',
      }
    );
  }

  if (typeof router !== "boolean") {
    throw new CliError(
      `Option "--router" must be a boolean (received ${typeof router}).`
    );
  }

  if (typeof axios !== "boolean") {
    throw new CliError(
      `Option "--axios" must be a boolean (received ${typeof axios}).`
    );
  }

  if (nodeVersion !== null) {
    validateNodeCompatibility({ type: "frontend" }, nodeVersion);
  }

  return {
    architecture,
    language,
    styling,
    state,
    router,
    axios,
  };
}

/**
 * Validate and resolve fullstack generator options, enforcing independent defaults,
 * shorthand override precedence, backend ORM/language compatibility, and Node engines.
 *
 * @param {{ architecture?: string, frontendArchitecture?: string, backendArchitecture?: string, language?: string, frontendLanguage?: string, backendLanguage?: string, styling?: string, state?: string, router?: boolean, axios?: boolean, orm?: string, prismaVersion?: string | null, database?: string, requirePrismaVersion?: boolean, nodeVersion?: string | null }} [options]
 * @returns {{ frontend: ReturnType<typeof validateFrontendOptions>, backend: ReturnType<typeof validateBackendOptions> }}
 */
export function validateFullstackOptions(options = {}) {
  if (options === null || typeof options !== "object" || Array.isArray(options)) {
    throw new CliError("Fullstack options must be provided as an object.");
  }

  const {
    architecture,
    frontendArchitecture,
    backendArchitecture,
    language,
    frontendLanguage,
    backendLanguage,
    styling,
    state,
    router,
    axios = true,
    orm,
    prismaVersion,
    database,
    requirePrismaVersion = true,
    nodeVersion = process.versions.node,
  } = options;

  if (architecture !== undefined) {
    const normalizedArchitecture = normalizeSupportedEnum(
      architecture,
      SUPPORTED_BACKEND_OPTIONS.architecture
    );
    if (
      typeof normalizedArchitecture !== "string" ||
      !SUPPORTED_BACKEND_OPTIONS.architecture.includes(normalizedArchitecture)
    ) {
      throw new CliError(
        `Unsupported architecture "${String(normalizedArchitecture)}".`,
        {
          hint: "Supported architectures: mvc, modular.",
        }
      );
    }
  }

  if (language !== undefined) {
    const normalizedLanguage = normalizeSupportedEnum(
      language,
      SUPPORTED_BACKEND_OPTIONS.language
    );
    if (
      typeof normalizedLanguage !== "string" ||
      !SUPPORTED_BACKEND_OPTIONS.language.includes(normalizedLanguage)
    ) {
      throw new CliError(
        `Unsupported language "${String(normalizedLanguage)}".`,
        {
          hint: "Supported languages: javascript, typescript.",
        }
      );
    }
  }

  const resolvedFrontendArchitecture =
    frontendArchitecture ?? architecture ?? "mvc";
  const resolvedBackendArchitecture =
    backendArchitecture ?? architecture ?? "mvc";
  const resolvedFrontendLanguage =
    frontendLanguage ?? language ?? "javascript";
  const resolvedBackendLanguage = backendLanguage ?? language ?? "javascript";

  const frontend = validateFrontendOptions({
    architecture: resolvedFrontendArchitecture,
    language: resolvedFrontendLanguage,
    styling,
    state,
    router,
    axios,
    nodeVersion,
  });

  const normalizedBackendLanguage = normalizeSupportedEnum(
    resolvedBackendLanguage,
    SUPPORTED_BACKEND_OPTIONS.language
  );
  const normalizedDatabase =
    database === undefined
      ? undefined
      : normalizeSupportedEnum(database, SUPPORTED_BACKEND_OPTIONS.database);
  const inferredOrm =
    orm !== undefined
      ? orm
      : normalizedDatabase === "postgresql"
        ? "prisma"
        : normalizedDatabase === "mongodb"
          ? undefined
          : normalizedBackendLanguage === "typescript"
            ? "prisma"
            : "mongoose";

  const backend = validateBackendOptions({
    architecture: resolvedBackendArchitecture,
    language: resolvedBackendLanguage,
    orm: inferredOrm,
    prismaVersion,
    database,
    requirePrismaVersion,
    nodeVersion,
  });

  return {
    frontend,
    backend,
  };
}

/**
 * Validate arguments passed to `rdk create`.
 *
 * @param {string[]} args
 * @param {string} [cwd]
 * @returns {Promise<{ type: string, typeInfo: { name: string, status: string, summary: string }, projectName: string | null, destination: { baseDir: string, targetDir: string, exists: boolean, isEmpty: boolean } | null }>}
 */
export async function validateCreateCommandArgs(args, cwd = process.cwd()) {
  const [type, projectName, ...extraArgs] = args;

  if (!type) {
    throw new CliError('Missing project type for "create".', {
      hint: 'Supported project types: "frontend" (React MVC & Modular JS/TS), "backend" (Express), and "fullstack" (React + Express). Run "rdk create --help" for details.',
    });
  }

  if (!Object.hasOwn(PROJECT_TYPES, type)) {
    throw new CliError(`Unknown project type "${type}".`, {
      hint: 'Supported project types: frontend, backend, fullstack. Run "rdk create --help" for details.',
    });
  }

  if (extraArgs.length > 0) {
    throw new CliError(`Unexpected extra argument "${extraArgs[0]}".`, {
      hint: "Usage: rdk create <type> [project-name]",
    });
  }

  const typeInfo = PROJECT_TYPES[type];

  if (typeInfo.status === "planned") {
    throw new CliError(
      `Project type "${type}" is not implemented yet (planned for a future phase).`,
      {
        hint: 'Implemented project types: "frontend", "backend", and "fullstack". Run "rdk create --help" for details.',
        exitCode: 1,
      }
    );
  }

  let validatedName = null;
  let destination = null;

  if (projectName !== undefined) {
    validatedName = validateProjectName(projectName);
    destination = await ensureSafeDestination(cwd, validatedName);
  }

  return {
    type,
    typeInfo,
    projectName: validatedName,
    destination,
  };
}

import readline from "node:readline";
import {
  validateFullstackOptions,
  validateNodeCompatibility,
} from "../core/validate-options.js";
import { CliError } from "../utils/errors.js";
import { ensureSafeDestination } from "../utils/file-system.js";
import { validateProjectName } from "../utils/naming.js";

function hasOptionValue(value) {
  return value !== undefined && value !== null;
}

function createLineReader(rl, stdin) {
  const queuedLines = [];
  const waitingResolvers = [];
  let closed = Boolean(stdin?.readableEnded && stdin?.readableLength === 0);

  function onLine(line) {
    if (waitingResolvers.length > 0) {
      const resolve = waitingResolvers.shift();
      resolve({ value: line, done: false });
    } else {
      queuedLines.push(line);
    }
  }

  function onClose() {
    closed = true;
    while (waitingResolvers.length > 0) {
      const resolve = waitingResolvers.shift();
      resolve({ value: undefined, done: true });
    }
  }

  function onSigint() {
    rl.close();
  }

  rl.on("line", onLine);
  rl.on("close", onClose);
  rl.on("SIGINT", onSigint);

  function nextLine(promptText, stdout) {
    if (queuedLines.length > 0) {
      stdout.write(promptText);
      return Promise.resolve(queuedLines.shift());
    }

    if (closed) {
      return Promise.reject(
        new CliError("Prompt cancelled by user.", { exitCode: 1 })
      );
    }

    stdout.write(promptText);

    return new Promise((resolve, reject) => {
      waitingResolvers.push(({ value, done }) => {
        if (done) {
          reject(new CliError("Prompt cancelled by user.", { exitCode: 1 }));
        } else {
          resolve(value);
        }
      });
    });
  }

  function cleanup() {
    rl.off("line", onLine);
    rl.off("close", onClose);
    rl.off("SIGINT", onSigint);
    onClose();
    rl.close();
  }

  return { nextLine, cleanup };
}

async function promptProjectName(reader, initialProjectName, cwd, stdout) {
  if (hasOptionValue(initialProjectName)) {
    const safeName = validateProjectName(initialProjectName);
    const destination = await ensureSafeDestination(cwd, safeName);
    return { projectName: safeName, destination };
  }

  while (true) {
    const answer = await reader.nextLine("Project name (my-fullstack): ", stdout);
    const candidate = answer.trim() === "" ? "my-fullstack" : answer.trim();

    try {
      const safeName = validateProjectName(candidate);
      const destination = await ensureSafeDestination(cwd, safeName);
      return { projectName: safeName, destination };
    } catch (error) {
      if (error instanceof CliError) {
        stdout.write(`Error: ${error.message}\n`);
        if (error.hint) {
          stdout.write(`Hint: ${error.hint}\n`);
        }
        continue;
      }
      throw error;
    }
  }
}

async function promptSingleOption(reader, heading, options, stdout) {
  stdout.write(`\n${heading}\n`);
  for (const option of options) {
    stdout.write(`  ${option.key}) ${option.label}\n`);
  }

  while (true) {
    const answer = await reader.nextLine("Select option (1): ", stdout);
    const trimmed = answer.trim();
    const selectedKey = trimmed === "" ? "1" : trimmed;
    const match = options.find((option) => option.key === selectedKey);

    if (match) {
      return match.value;
    }

    const validKeys = options.map((option) => option.key).join(" or ");
    stdout.write(
      options.length === 1
        ? `Invalid selection. Enter ${validKeys} to choose the available option.\n`
        : `Invalid selection. Enter ${validKeys} to choose an option.\n`
    );
  }
}

async function promptConfirmation(reader, question, defaultYes, stdout) {
  const hint = defaultYes ? "Y/n" : "y/N";
  while (true) {
    const answer = await reader.nextLine(`\n${question} (${hint}): `, stdout);
    const normalized = answer.trim().toLowerCase();

    if (normalized === "") {
      return defaultYes;
    }
    if (normalized === "y" || normalized === "yes") {
      return true;
    }
    if (normalized === "n" || normalized === "no") {
      return false;
    }

    stdout.write("Please answer y (yes) or n (no).\n");
  }
}

/**
 * Collect fullstack React + Express configuration interactively from the user.
 *
 * @param {{ initialProjectName?: string | null, initialArchitecture?: string | null, initialFrontendArchitecture?: string | null, initialBackendArchitecture?: string | null, initialLanguage?: string | null, initialFrontendLanguage?: string | null, initialBackendLanguage?: string | null, initialStyling?: string | null, initialState?: string | null, initialRouter?: boolean | null, initialAxios?: boolean | null, initialOrm?: string | null, initialPrismaVersion?: string | null, initialDatabase?: string | null, cwd?: string, stdin?: NodeJS.ReadableStream, stdout?: { write: (chunk: string) => unknown } }} [options]
 */
export async function promptFullstackOptions(options = {}) {
  const {
    initialProjectName = null,
    initialArchitecture = null,
    initialFrontendArchitecture = null,
    initialBackendArchitecture = null,
    initialLanguage = null,
    initialFrontendLanguage = null,
    initialBackendLanguage = null,
    initialStyling = null,
    initialState = null,
    initialRouter = null,
    initialAxios = null,
    initialOrm = null,
    initialPrismaVersion = null,
    initialDatabase = null,
    cwd = process.cwd(),
    stdin = process.stdin,
    stdout = process.stdout,
  } = options;

  const isRealTty = Boolean(
    stdin?.isTTY && typeof stdin.setRawMode === "function"
  );
  const rl = readline.createInterface({
    input: stdin,
    output: stdout,
    terminal: isRealTty,
  });
  const reader = createLineReader(rl, stdin);

  try {
    const prevalidated = validateFullstackOptions({
      ...(hasOptionValue(initialArchitecture)
        ? { architecture: initialArchitecture }
        : {}),
      ...(hasOptionValue(initialFrontendArchitecture)
        ? { frontendArchitecture: initialFrontendArchitecture }
        : {}),
      ...(hasOptionValue(initialBackendArchitecture)
        ? { backendArchitecture: initialBackendArchitecture }
        : {}),
      ...(hasOptionValue(initialLanguage)
        ? { language: initialLanguage }
        : {}),
      ...(hasOptionValue(initialFrontendLanguage)
        ? { frontendLanguage: initialFrontendLanguage }
        : {}),
      ...(hasOptionValue(initialBackendLanguage)
        ? { backendLanguage: initialBackendLanguage }
        : {}),
      ...(hasOptionValue(initialStyling) ? { styling: initialStyling } : {}),
      ...(hasOptionValue(initialState) ? { state: initialState } : {}),
      ...(hasOptionValue(initialRouter) ? { router: initialRouter } : {}),
      axios: hasOptionValue(initialAxios) ? initialAxios : true,
      ...(hasOptionValue(initialOrm) ? { orm: initialOrm } : {}),
      ...(hasOptionValue(initialPrismaVersion)
        ? { prismaVersion: initialPrismaVersion }
        : {}),
      ...(hasOptionValue(initialDatabase) ? { database: initialDatabase } : {}),
      requirePrismaVersion: false,
    });

    const { projectName, destination } = await promptProjectName(
      reader,
      initialProjectName,
      cwd,
      stdout
    );

    const hasFrontendArchitecture =
      hasOptionValue(initialFrontendArchitecture) ||
      hasOptionValue(initialArchitecture);
    const hasBackendArchitecture =
      hasOptionValue(initialBackendArchitecture) ||
      hasOptionValue(initialArchitecture);
    const hasFrontendLanguage =
      hasOptionValue(initialFrontendLanguage) || hasOptionValue(initialLanguage);
    const hasBackendLanguage =
      hasOptionValue(initialBackendLanguage) || hasOptionValue(initialLanguage);

    const frontendArchitecture = hasFrontendArchitecture
      ? prevalidated.frontend.architecture
      : await promptSingleOption(
          reader,
          "Select frontend architecture:",
          [
            { key: "1", value: "mvc", label: "MVC-inspired (React + Vite)" },
            {
              key: "2",
              value: "modular",
              label: "Modular / feature-based (React + Vite)",
            },
          ],
          stdout
        );

    const frontendLanguage = hasFrontendLanguage
      ? prevalidated.frontend.language
      : await promptSingleOption(
          reader,
          "Select frontend language:",
          [
            { key: "1", value: "javascript", label: "JavaScript (ESM / JSX)" },
            { key: "2", value: "typescript", label: "TypeScript (TSX)" },
          ],
          stdout
        );

    const styling = hasOptionValue(initialStyling)
      ? prevalidated.frontend.styling
      : await promptSingleOption(
          reader,
          "Select frontend styling:",
          [
            { key: "1", value: "plain", label: "Plain CSS" },
            {
              key: "2",
              value: "tailwind",
              label: "Tailwind CSS (v4 + @tailwindcss/vite)",
            },
          ],
          stdout
        );

    const state = hasOptionValue(initialState)
      ? prevalidated.frontend.state
      : await promptSingleOption(
          reader,
          "Select frontend state management:",
          [
            { key: "1", value: "none", label: "None (local React state)" },
            {
              key: "2",
              value: "redux",
              label: "Redux Toolkit (@reduxjs/toolkit + react-redux)",
            },
          ],
          stdout
        );

    const router = hasOptionValue(initialRouter)
      ? prevalidated.frontend.router
      : await promptConfirmation(
          reader,
          "Include React Router in client?",
          false,
          stdout
        );

    const axios = hasOptionValue(initialAxios)
      ? prevalidated.frontend.axios
      : await promptConfirmation(
          reader,
          "Include Axios API client (preconfigured for backend connection)?",
          true,
          stdout
        );

    const backendArchitecture = hasBackendArchitecture
      ? prevalidated.backend.architecture
      : await promptSingleOption(
          reader,
          "Select backend architecture:",
          [
            {
              key: "1",
              value: "mvc",
              label: "MVC (controllers, services, routes)",
            },
            {
              key: "2",
              value: "modular",
              label: "Modular (feature modules under src/modules/)",
            },
          ],
          stdout
        );

    const normalizedInitialOrm = hasOptionValue(initialOrm)
      ? prevalidated.backend.orm
      : null;
    const normalizedInitialDatabase = hasOptionValue(initialDatabase)
      ? prevalidated.backend.database
      : null;

    const backendLanguageOptions =
      normalizedInitialOrm === "mongoose" ||
      normalizedInitialDatabase === "mongodb"
        ? [{ key: "1", value: "javascript", label: "JavaScript (ESM)" }]
        : [
            { key: "1", value: "javascript", label: "JavaScript (ESM)" },
            {
              key: "2",
              value: "typescript",
              label: "TypeScript (ESM / NodeNext, Prisma only)",
            },
          ];

    const backendLanguage = hasBackendLanguage
      ? prevalidated.backend.language
      : await promptSingleOption(
          reader,
          "Select backend language:",
          backendLanguageOptions,
          stdout
        );

    const prismaOnly =
      backendLanguage === "typescript" ||
      normalizedInitialDatabase === "postgresql" ||
      hasOptionValue(initialPrismaVersion);

    const ormOptions = prismaOnly
      ? [{ key: "1", value: "prisma", label: "Prisma (PostgreSQL ORM)" }]
      : normalizedInitialDatabase === "mongodb"
        ? [{ key: "1", value: "mongoose", label: "Mongoose (MongoDB ODM)" }]
        : [
            { key: "1", value: "mongoose", label: "Mongoose (MongoDB)" },
            { key: "2", value: "prisma", label: "Prisma (PostgreSQL)" },
          ];

    if (!hasOptionValue(initialOrm) && backendLanguage === "typescript") {
      stdout.write(
        "\nTypeScript currently supports Prisma only. Choose JavaScript to use Mongoose.\n"
      );
    }

    const orm = hasOptionValue(initialOrm)
      ? prevalidated.backend.orm
      : await promptSingleOption(
          reader,
          "Select backend ORM:",
          ormOptions,
          stdout
        );

    let prismaVersion = prevalidated.backend.prismaVersion;
    if (orm === "prisma" && prismaVersion === null) {
      prismaVersion = await promptSingleOption(
        reader,
        "Select Prisma version:",
        [
          {
            key: "1",
            value: "7",
            label: "Prisma 7 (schema.prisma + PrismaClient)",
          },
          {
            key: "2",
            value: "8",
            label: "Prisma 8 (contract.prisma + Postgres ORM)",
          },
        ],
        stdout
      );
      validateNodeCompatibility({ orm: "prisma", prismaVersion });
    }

    const databaseOptions =
      orm === "prisma"
        ? [{ key: "1", value: "postgresql", label: "PostgreSQL" }]
        : [{ key: "1", value: "mongodb", label: "MongoDB" }];

    const database = hasOptionValue(initialDatabase)
      ? prevalidated.backend.database
      : await promptSingleOption(
          reader,
          "Select backend database:",
          databaseOptions,
          stdout
        );

    const validatedSelection = validateFullstackOptions({
      frontendArchitecture,
      backendArchitecture,
      frontendLanguage,
      backendLanguage,
      styling,
      state,
      router,
      axios,
      orm,
      prismaVersion,
      database,
      requirePrismaVersion: true,
    });

    const clientPackages = [];
    if (validatedSelection.frontend.router) {
      clientPackages.push("React Router");
    }
    if (validatedSelection.frontend.axios) {
      clientPackages.push("Axios");
    }

    stdout.write("\nSelected full-stack configuration:\n");
    stdout.write(`  Project name: ${projectName}\n`);
    stdout.write(`  Destination:  ${destination.targetDir}\n`);
    stdout.write(
      `  Client:       ${validatedSelection.frontend.architecture.toUpperCase()} / ${validatedSelection.frontend.language} / ${validatedSelection.frontend.styling} / ${validatedSelection.frontend.state} / ${clientPackages.length > 0 ? clientPackages.join(", ") : "none"}\n`
    );
    stdout.write(
      `  Server:       ${validatedSelection.backend.architecture.toUpperCase()} / ${validatedSelection.backend.language} / ${
        validatedSelection.backend.orm === "prisma"
          ? `Prisma ${validatedSelection.backend.prismaVersion}`
          : "Mongoose"
      } / ${validatedSelection.backend.database} / CORS enabled\n`
    );

    const confirmed = await promptConfirmation(
      reader,
      "Create project?",
      true,
      stdout
    );

    return {
      confirmed,
      projectName,
      frontend: validatedSelection.frontend,
      backend: validatedSelection.backend,
      destination,
    };
  } finally {
    reader.cleanup();
  }
}

import readline from "node:readline";
import {
  validateBackendOptions,
  validateNodeCompatibility,
} from "../core/validate-options.js";
import { CliError } from "../utils/errors.js";
import { ensureSafeDestination } from "../utils/file-system.js";
import { validateProjectName } from "../utils/naming.js";

function hasOptionValue(value) {
  return value !== undefined && value !== null;
}

function prevalidatePartialOptions({
  initialArchitecture,
  initialLanguage,
  initialOrm,
  initialPrismaVersion,
  initialDatabase,
}) {
  const hasExplicitOrm = hasOptionValue(initialOrm);
  const normalizedLanguage =
    typeof initialLanguage === "string"
      ? initialLanguage.toLowerCase()
      : initialLanguage;
  const normalizedDatabase =
    typeof initialDatabase === "string"
      ? initialDatabase.toLowerCase()
      : initialDatabase;
  const impliedOrm = hasExplicitOrm
    ? initialOrm
    : normalizedDatabase === "postgresql"
      ? "prisma"
      : normalizedDatabase === "mongodb"
        ? undefined
        : normalizedLanguage === "typescript" ||
            hasOptionValue(initialPrismaVersion)
          ? "prisma"
          : "mongoose";

  const candidate = {
    ...(impliedOrm !== undefined ? { orm: impliedOrm } : {}),
    requirePrismaVersion: false,
  };

  if (hasOptionValue(initialArchitecture)) {
    candidate.architecture = initialArchitecture;
  }
  if (hasOptionValue(initialLanguage)) {
    candidate.language = initialLanguage;
  }
  if (hasOptionValue(initialPrismaVersion)) {
    candidate.prismaVersion = initialPrismaVersion;
  }
  if (hasOptionValue(initialDatabase)) {
    candidate.database = initialDatabase;
  }

  const validated = validateBackendOptions(candidate);

  return {
    architecture: hasOptionValue(initialArchitecture)
      ? validated.architecture
      : null,
    language: hasOptionValue(initialLanguage) ? validated.language : null,
    orm: hasExplicitOrm ? validated.orm : null,
    prismaVersion: hasOptionValue(initialPrismaVersion)
      ? validated.prismaVersion
      : null,
    database: hasOptionValue(initialDatabase) ? validated.database : null,
  };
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
    // Drain lines that arrived before this prompt (e.g. single-chunk/piped input across async checks).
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
  if (initialProjectName !== undefined && initialProjectName !== null) {
    const safeName = validateProjectName(initialProjectName);
    const destination = await ensureSafeDestination(cwd, safeName);
    return { projectName: safeName, destination };
  }

  while (true) {
    const answer = await reader.nextLine("Project name (my-api): ", stdout);
    const candidate = answer.trim() === "" ? "my-api" : answer.trim();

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

async function promptConfirmation(reader, question, stdout) {
  while (true) {
    const answer = await reader.nextLine(`\n${question} (Y/n): `, stdout);
    const normalized = answer.trim().toLowerCase();

    if (normalized === "" || normalized === "y" || normalized === "yes") {
      return true;
    }
    if (normalized === "n" || normalized === "no") {
      return false;
    }

    stdout.write("Please answer y (yes) or n (no).\n");
  }
}

/**
 * Collect backend MVC/Modular + Mongoose or Prisma configuration interactively from the user.
 *
 * @param {{ initialProjectName?: string | null, initialArchitecture?: string | null, initialLanguage?: string | null, initialOrm?: string | null, initialPrismaVersion?: string | null, initialDatabase?: string | null, cwd?: string, stdin?: NodeJS.ReadableStream, stdout?: { write: (chunk: string) => unknown } }} [options]
 * @returns {Promise<{ confirmed: boolean, projectName: string, architecture: string, language: string, orm: string, prismaVersion: string | null, database: string, destination: { baseDir: string, targetDir: string, exists: boolean, isEmpty: boolean } }>}
 */
export async function promptBackendOptions(options = {}) {
  const {
    initialProjectName = null,
    initialArchitecture = null,
    initialLanguage = null,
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
    const preselected = prevalidatePartialOptions({
      initialArchitecture,
      initialLanguage,
      initialOrm,
      initialPrismaVersion,
      initialDatabase,
    });

    const { projectName, destination } = await promptProjectName(
      reader,
      initialProjectName,
      cwd,
      stdout
    );

    const architecture =
      preselected.architecture ??
      (await promptSingleOption(
        reader,
        "Select architecture:",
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
      ));

    const languageOptions = [
      { key: "1", value: "javascript", label: "JavaScript (ESM)" },
      { key: "2", value: "typescript", label: "TypeScript (ESM / NodeNext)" },
    ];

    const language =
      preselected.language ??
      (await promptSingleOption(
        reader,
        "Select language:",
        languageOptions,
        stdout
      ));

    const prismaOnlyFromSelections =
      preselected.database === "postgresql" || preselected.prismaVersion !== null;

    const ormOptions = prismaOnlyFromSelections
      ? [
          {
            key: "1",
            value: "prisma",
            label: "Prisma (PostgreSQL ORM)",
          },
        ]
      : preselected.database === "mongodb"
        ? [
            {
              key: "1",
              value: "mongoose",
              label: "Mongoose (MongoDB ODM)",
            },
          ]
        : language === "typescript"
          ? [
              { key: "1", value: "prisma", label: "Prisma (PostgreSQL)" },
              { key: "2", value: "mongoose", label: "Mongoose (MongoDB)" },
            ]
          : [
              { key: "1", value: "mongoose", label: "Mongoose (MongoDB)" },
              { key: "2", value: "prisma", label: "Prisma (PostgreSQL)" },
            ];

    const orm =
      preselected.orm ??
      (await promptSingleOption(reader, "Select ORM:", ormOptions, stdout));

    let prismaVersion = preselected.prismaVersion;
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

    const database =
      preselected.database ??
      (await promptSingleOption(
        reader,
        "Select database:",
        databaseOptions,
        stdout
      ));

    const validatedSelection = validateBackendOptions({
      architecture,
      language,
      orm,
      prismaVersion,
      database,
    });

    stdout.write("\nSelected configuration:\n");
    stdout.write(`  Project name: ${projectName}\n`);
    stdout.write(`  Destination:  ${destination.targetDir}\n`);
    stdout.write(
      `  Architecture: ${validatedSelection.architecture.toUpperCase()}\n`
    );
    stdout.write(`  Language:     ${validatedSelection.language}\n`);
    stdout.write(
      `  ORM:          ${
        validatedSelection.orm === "prisma"
          ? `Prisma ${validatedSelection.prismaVersion}`
          : "Mongoose"
      }\n`
    );
    stdout.write(
      `  Database:     ${
        validatedSelection.database === "postgresql" ? "PostgreSQL" : "MongoDB"
      }\n`
    );

    const confirmed = await promptConfirmation(reader, "Create project?", stdout);

    return {
      confirmed,
      projectName,
      architecture: validatedSelection.architecture,
      language: validatedSelection.language,
      orm: validatedSelection.orm,
      prismaVersion: validatedSelection.prismaVersion,
      database: validatedSelection.database,
      destination,
    };
  } finally {
    reader.cleanup();
  }
}

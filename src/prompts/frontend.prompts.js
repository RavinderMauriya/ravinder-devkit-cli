import readline from "node:readline";
import { validateFrontendOptions } from "../core/validate-options.js";
import { CliError } from "../utils/errors.js";
import { ensureSafeDestination } from "../utils/file-system.js";
import { validateProjectName } from "../utils/naming.js";

function hasOptionValue(value) {
  return value !== undefined && value !== null;
}

function prevalidatePartialOptions({
  initialArchitecture,
  initialLanguage,
  initialStyling,
  initialState,
  initialRouter,
  initialAxios,
}) {
  const candidate = {};

  if (hasOptionValue(initialArchitecture)) {
    candidate.architecture = initialArchitecture;
  }
  if (hasOptionValue(initialLanguage)) {
    candidate.language = initialLanguage;
  }
  if (hasOptionValue(initialStyling)) {
    candidate.styling = initialStyling;
  }
  if (hasOptionValue(initialState)) {
    candidate.state = initialState;
  }
  if (hasOptionValue(initialRouter)) {
    candidate.router = initialRouter;
  }
  if (hasOptionValue(initialAxios)) {
    candidate.axios = initialAxios;
  }

  const validated = validateFrontendOptions(candidate);

  return {
    architecture: hasOptionValue(initialArchitecture)
      ? validated.architecture
      : null,
    language: hasOptionValue(initialLanguage) ? validated.language : null,
    styling: hasOptionValue(initialStyling) ? validated.styling : null,
    state: hasOptionValue(initialState) ? validated.state : null,
    router: hasOptionValue(initialRouter) ? validated.router : null,
    axios: hasOptionValue(initialAxios) ? validated.axios : null,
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
    const answer = await reader.nextLine("Project name (my-frontend): ", stdout);
    const candidate = answer.trim() === "" ? "my-frontend" : answer.trim();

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
 * Collect React frontend configuration interactively from the user.
 *
 * @param {{ initialProjectName?: string | null, initialArchitecture?: string | null, initialLanguage?: string | null, initialStyling?: string | null, initialState?: string | null, initialRouter?: boolean | null, initialAxios?: boolean | null, cwd?: string, stdin?: NodeJS.ReadableStream, stdout?: { write: (chunk: string) => unknown } }} [options]
 * @returns {Promise<{ confirmed: boolean, projectName: string, architecture: string, language: string, styling: string, state: string, router: boolean, axios: boolean, destination: { baseDir: string, targetDir: string, exists: boolean, isEmpty: boolean } }>}
 */
export async function promptFrontendOptions(options = {}) {
  const {
    initialProjectName = null,
    initialArchitecture = null,
    initialLanguage = null,
    initialStyling = null,
    initialState = null,
    initialRouter = null,
    initialAxios = null,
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
      initialStyling,
      initialState,
      initialRouter,
      initialAxios,
    });

    const { projectName, destination } = await promptProjectName(
      reader,
      initialProjectName,
      cwd,
      stdout
    );

    if (preselected.architecture === null) {
      stdout.write(
        "\nReact supports MVC (pages/layouts/services) or Modular (feature modules under src/modules/).\n"
      );
    }

    const architecture =
      preselected.architecture ??
      (await promptSingleOption(
        reader,
        "Select architecture:",
        [
          {
            key: "1",
            value: "mvc",
            label: "MVC-inspired (React + Vite)",
          },
          {
            key: "2",
            value: "modular",
            label: "Modular / feature-based (React + Vite)",
          },
        ],
        stdout
      ));

    const language =
      preselected.language ??
      (await promptSingleOption(
        reader,
        "Select language:",
        [
          {
            key: "1",
            value: "javascript",
            label: "JavaScript (ESM / JSX)",
          },
          {
            key: "2",
            value: "typescript",
            label: "TypeScript (TSX)",
          },
        ],
        stdout
      ));

    const styling =
      preselected.styling ??
      (await promptSingleOption(
        reader,
        "Select styling:",
        [
          {
            key: "1",
            value: "plain",
            label: "Plain CSS",
          },
          {
            key: "2",
            value: "tailwind",
            label: "Tailwind CSS (v4 + @tailwindcss/vite)",
          },
        ],
        stdout
      ));

    const state =
      preselected.state ??
      (await promptSingleOption(
        reader,
        "Select state management:",
        [
          {
            key: "1",
            value: "none",
            label: "None (local React state)",
          },
          {
            key: "2",
            value: "redux",
            label: "Redux Toolkit (@reduxjs/toolkit + react-redux)",
          },
        ],
        stdout
      ));

    const router =
      preselected.router ??
      (await promptConfirmation(
        reader,
        "Include React Router for client-side routing?",
        false,
        stdout
      ));

    const axios =
      preselected.axios ??
      (await promptConfirmation(
        reader,
        "Include Axios API client?",
        false,
        stdout
      ));

    const validatedSelection = validateFrontendOptions({
      architecture,
      language,
      styling,
      state,
      router,
      axios,
    });

    const optionalLabels = [];
    if (validatedSelection.router) {
      optionalLabels.push("React Router");
    }
    if (validatedSelection.axios) {
      optionalLabels.push("Axios");
    }

    stdout.write("\nSelected configuration:\n");
    stdout.write(`  Project name: ${projectName}\n`);
    stdout.write(`  Destination:  ${destination.targetDir}\n`);
    stdout.write(
      `  Architecture: ${validatedSelection.architecture.toUpperCase()} (${
        validatedSelection.architecture === "modular"
          ? "Modular / feature-based"
          : "MVC-inspired"
      })\n`
    );
    stdout.write(`  Language:     ${validatedSelection.language}\n`);
    stdout.write(`  Styling:      ${validatedSelection.styling}\n`);
    stdout.write(`  State:        ${validatedSelection.state}\n`);
    stdout.write(
      `  Packages:     ${
        optionalLabels.length > 0 ? optionalLabels.join(", ") : "none (core React + Vite)"
      }\n`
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
      architecture: validatedSelection.architecture,
      language: validatedSelection.language,
      styling: validatedSelection.styling,
      state: validatedSelection.state,
      router: validatedSelection.router,
      axios: validatedSelection.axios,
      destination,
    };
  } finally {
    reader.cleanup();
  }
}

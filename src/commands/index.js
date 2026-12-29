import { parseCliArgs } from "../core/parse-args.js";
import { CliError } from "../utils/errors.js";
import { readPackageMetadata } from "../utils/file-system.js";
import { createLogger } from "../utils/logger.js";
import { getCreateHelpText, handleCreateCommand } from "./create.js";

/**
 * Return top-level CLI help text.
 *
 * @returns {string}
 */
export function getRootHelpText() {
  return [
    "RDK - React & Express Project Generator CLI",
    "",
    "Usage:",
    "  rdk <command> [options]",
    "",
    "Commands:",
    "  create <type> [project-name]   Validate and prepare a new project setup",
    "  help [command]                 Show help for a command",
    "",
    'Project types for "create":',
    "  frontend   React + Vite MVC & Modular application (JavaScript and TypeScript, optional Tailwind CSS, Redux Toolkit, React Router, and Axios)",
    "  backend    Express MVC & Modular API server (Mongoose/MongoDB, Prisma 7/8 PostgreSQL)",
    "  fullstack  React + Express repository (separate client/ and server/ packages)",
    "",
    "Options:",
    "  -h, --help                     Show this help message",
    "  -v, --version                  Show the CLI version",
    "",
    "Examples:",
    "  npx rdk --help",
    "  npx rdk --version",
    "  npx rdk create fullstack",
    "  npx rdk create fullstack my-app --yes",
    "  npx rdk create fullstack my-app --frontend-language typescript --backend-language javascript --yes",
    "  npx rdk create frontend",
    "  npx rdk create frontend my-frontend --yes",
    "  npx rdk create frontend my-frontend --architecture modular --styling tailwind --yes",
    "  npx rdk create frontend my-frontend --state redux --yes",
    "  npx rdk create frontend my-frontend --language typescript --router --axios --yes",
    "  npx rdk create backend",
    "  npx rdk create backend my-api --yes",
    "  npx rdk create backend my-api --architecture modular --yes",
    "  npx rdk create backend my-api --language typescript --orm prisma --prisma-version 8 --yes",
  ].join("\n");
}

/**
 * Run the RDK CLI and return an exit code.
 *
 * @param {string[]} argv
 * @param {{ cwd?: string, io?: { stdout?: { write: (chunk: string) => unknown }, stderr?: { write: (chunk: string) => unknown } } }} [options]
 * @returns {Promise<number>}
 */
export async function runCli(argv, options = {}) {
  const cwd = options.cwd ?? process.cwd();
  const io = options.io ?? {};
  const stderr = io.stderr ?? process.stderr;
  const logger = createLogger(io);

  try {
    const parsed = parseCliArgs(argv);

    if (parsed.command === "version") {
      const pkg = await readPackageMetadata();
      logger.plain(`${pkg.name} v${pkg.version}`);
      return 0;
    }

    if (parsed.command === "help") {
      logger.plain(
        parsed.topic === "create" ? getCreateHelpText() : getRootHelpText()
      );
      return 0;
    }

    if (parsed.command === "create") {
      return await handleCreateCommand(parsed.args, {
        help: parsed.help,
        flags: parsed.flags,
        cwd,
        logger,
        stdin: io.stdin,
        stdout: io.stdout,
      });
    }

    throw new CliError(`Unsupported command "${parsed.command}".`);
  } catch (error) {
    if (error instanceof CliError) {
      logger.error(error.message, error.hint);
      return error.exitCode;
    }

    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Unexpected error: ${message}`);

    if (process.env.RDK_DEBUG === "1" && error instanceof Error && error.stack) {
      stderr.write(`${error.stack}\n`);
    }

    return 1;
  }
}

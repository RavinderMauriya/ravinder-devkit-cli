import { parseArgs } from "node:util";
import { CliError } from "../utils/errors.js";
import { validateProjectName } from "../utils/naming.js";

const SUPPORTED_ENUM_VALUES = Object.freeze({
  architecture: new Set(["mvc", "modular"]),
  language: new Set(["javascript", "typescript"]),
  styling: new Set(["plain", "tailwind"]),
  state: new Set(["none", "redux"]),
  orm: new Set(["mongoose", "prisma"]),
  database: new Set(["mongodb", "postgresql"]),
});

const ENUM_KEY_ALIASES = Object.freeze({
  frontendArchitecture: "architecture",
  backendArchitecture: "architecture",
  frontendLanguage: "language",
  backendLanguage: "language",
});

const STRING_OPTION_FLAGS = new Set([
  "--architecture",
  "--frontend-architecture",
  "--backend-architecture",
  "--language",
  "--frontend-language",
  "--backend-language",
  "--styling",
  "--state",
  "--orm",
  "--prisma-version",
  "--database",
]);

function normalizeSupportedEnum(key, value) {
  if (typeof value !== "string") {
    return value;
  }
  const allowed = SUPPORTED_ENUM_VALUES[ENUM_KEY_ALIASES[key] ?? key];
  if (!allowed) {
    return value;
  }
  const lower = value.toLowerCase();
  return allowed.has(lower) ? lower : value;
}

function findLeadingHyphenProjectName(argv) {
  if (argv[0] !== "create") {
    return null;
  }

  let typeSeen = false;
  for (let i = 1; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--") {
      break;
    }
    if (typeof token !== "string") {
      continue;
    }
    if (STRING_OPTION_FLAGS.has(token)) {
      i += 1;
      continue;
    }
    if (token.startsWith("--")) {
      continue;
    }
    if (token.startsWith("-")) {
      if (typeSeen && token.length > 2 && !/^-[hvy]+$/.test(token)) {
        return token;
      }
      continue;
    }
    typeSeen = true;
  }

  return null;
}

const STRING_OPTION_SPECS = [
  {
    key: "architecture",
    flag: "--architecture",
    allowed: '"mvc" or "modular"',
    example: 'Example: "rdk create backend my-api --architecture modular --yes".',
  },
  {
    key: "frontend-architecture",
    flag: "--frontend-architecture",
    allowed: '"mvc" or "modular"',
    example:
      'Example: "rdk create fullstack my-app --frontend-architecture modular --yes".',
  },
  {
    key: "backend-architecture",
    flag: "--backend-architecture",
    allowed: '"mvc" or "modular"',
    example:
      'Example: "rdk create fullstack my-app --backend-architecture mvc --yes".',
  },
  {
    key: "language",
    flag: "--language",
    allowed: '"javascript" or "typescript"',
    example:
      'Example: "rdk create backend my-api --language typescript --orm prisma --prisma-version 8 --yes".',
  },
  {
    key: "frontend-language",
    flag: "--frontend-language",
    allowed: '"javascript" or "typescript"',
    example:
      'Example: "rdk create fullstack my-app --frontend-language typescript --yes".',
  },
  {
    key: "backend-language",
    flag: "--backend-language",
    allowed: '"javascript" or "typescript"',
    example:
      'Example: "rdk create fullstack my-app --backend-language typescript --prisma-version 8 --yes".',
  },
  {
    key: "styling",
    flag: "--styling",
    allowed: '"plain" or "tailwind"',
    example: 'Example: "rdk create frontend my-ui --styling tailwind --yes".',
  },
  {
    key: "state",
    flag: "--state",
    allowed: '"none" or "redux"',
    example: 'Example: "rdk create frontend my-ui --state redux --yes".',
  },
  {
    key: "orm",
    flag: "--orm",
    allowed: '"mongoose" or "prisma"',
    example: 'Example: "rdk create backend my-api --orm prisma --prisma-version 8 --yes".',
  },
  {
    key: "prisma-version",
    flag: "--prisma-version",
    allowed: '"7" or "8"',
    example: 'Example: "rdk create backend my-api --orm prisma --prisma-version 7 --yes".',
  },
  {
    key: "database",
    flag: "--database",
    allowed: '"mongodb" or "postgresql"',
    example:
      'Example: "rdk create backend my-api --orm prisma --prisma-version 8 --database postgresql --yes".',
  },
];

/**
 * Parse raw CLI arguments into a normalized command descriptor.
 *
 * @param {string[]} argv
 * @returns {{ command: "help" | "version" | "create", topic: "root" | "create" | null, help: boolean, flags?: { yes: boolean, skipInstall: boolean, architecture?: string, frontendArchitecture?: string, backendArchitecture?: string, language?: string, frontendLanguage?: string, backendLanguage?: string, styling?: string, state?: string, orm?: string, prismaVersion?: string, database?: string, router?: boolean, axios?: boolean }, args: string[] }}
 */
export function parseCliArgs(argv) {
  if (!Array.isArray(argv)) {
    throw new CliError("CLI arguments must be provided as an array.");
  }

  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      strict: true,
      tokens: true,
      options: {
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
        yes: { type: "boolean", short: "y" },
        "skip-install": { type: "boolean" },
        architecture: { type: "string" },
        "frontend-architecture": { type: "string" },
        "backend-architecture": { type: "string" },
        language: { type: "string" },
        "frontend-language": { type: "string" },
        "backend-language": { type: "string" },
        styling: { type: "string" },
        state: { type: "string" },
        orm: { type: "string" },
        "prisma-version": { type: "string" },
        database: { type: "string" },
        router: { type: "boolean" },
        axios: { type: "boolean" },
        "no-axios": { type: "boolean" },
      },
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      error.code === "ERR_PARSE_ARGS_UNKNOWN_OPTION"
    ) {
      const leadingHyphenName = findLeadingHyphenProjectName(argv);
      if (leadingHyphenName !== null) {
        validateProjectName(leadingHyphenName);
      }
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new CliError(message, {
      hint: 'Run "rdk --help" to see available commands and options.',
    });
  }

  const { values, positionals, tokens } = parsed;

  // Reject duplicate flags using canonical token.name while ignoring positional and value tokens.
  const seenOptions = new Set();
  for (const token of tokens) {
    if (token.kind !== "option") {
      continue;
    }

    const canonicalName = token.name === "no-axios" ? "axios" : token.name;

    if (seenOptions.has(canonicalName)) {
      throw new CliError(
        `Duplicate option "${token.rawName}" cannot be specified more than once.`,
        {
          hint: 'Provide each CLI option at most once. Run "rdk --help" for usage.',
        }
      );
    }

    seenOptions.add(canonicalName);
  }

  for (const spec of STRING_OPTION_SPECS) {
    const value = values[spec.key];
    if (value !== undefined && (value.trim() === "" || value.startsWith("-"))) {
      throw new CliError(`Option "${spec.flag}" requires a value (${spec.allowed}).`, {
        hint: spec.example,
      });
    }
  }

  const hasCreateFlags = Boolean(
    values.yes ||
      values["skip-install"] ||
      values.architecture !== undefined ||
      values["frontend-architecture"] !== undefined ||
      values["backend-architecture"] !== undefined ||
      values.language !== undefined ||
      values["frontend-language"] !== undefined ||
      values["backend-language"] !== undefined ||
      values.styling !== undefined ||
      values.state !== undefined ||
      values.orm !== undefined ||
      values["prisma-version"] !== undefined ||
      values.database !== undefined ||
      values.router !== undefined ||
      values.axios !== undefined ||
      values["no-axios"] !== undefined
  );

  if (values.version) {
    if (positionals.length > 0) {
      throw new CliError('Option "--version" cannot be combined with a command.', {
        hint: 'Run "rdk --version" alone to display the CLI version.',
      });
    }

    if (values.help) {
      throw new CliError('Option "--version" cannot be combined with "--help".', {
        hint: 'Run "rdk --version" or "rdk --help".',
      });
    }

    if (hasCreateFlags) {
      throw new CliError('Option "--version" cannot be combined with create flags.', {
        hint: 'Run "rdk --version" alone to display the CLI version.',
      });
    }

    return {
      command: "version",
      topic: null,
      help: false,
      args: [],
    };
  }

  if (positionals.length === 0) {
    if (hasCreateFlags) {
      throw new CliError(
        'Project create options ("--yes", "--skip-install", "--architecture", "--frontend-architecture", "--backend-architecture", "--language", "--frontend-language", "--backend-language", "--styling", "--state", "--orm", "--prisma-version", "--database", "--router", "--axios", "--no-axios") can only be used with "create".',
        {
          hint: 'Example: "rdk create backend my-api --yes" or "rdk create frontend my-frontend --yes".',
        }
      );
    }

    return {
      command: "help",
      topic: "root",
      help: true,
      args: [],
    };
  }

  const [subcommand, ...rest] = positionals;

  if (subcommand === "help") {
    if (hasCreateFlags) {
      throw new CliError(
        'Project create options cannot be used with "help".',
        {
          hint: 'Run "rdk create --help" to view create options.',
        }
      );
    }

    if (rest.length === 0) {
      return {
        command: "help",
        topic: "root",
        help: true,
        args: [],
      };
    }

    if (rest.length > 1) {
      throw new CliError(`Unexpected argument "${rest[1]}" for "help".`, {
        hint: 'Run "rdk --help" or "rdk help create".',
      });
    }

    if (rest[0] === "create") {
      return {
        command: "help",
        topic: "create",
        help: true,
        args: [],
      };
    }

    throw new CliError(`Unknown command "${rest[0]}" in help.`, {
      hint: 'Run "rdk --help" to see available commands.',
    });
  }

  if (subcommand === "create") {
    const flags = {
      yes: Boolean(values.yes),
      skipInstall: Boolean(values["skip-install"]),
    };
    if (values.architecture !== undefined) {
      flags.architecture = normalizeSupportedEnum(
        "architecture",
        values.architecture
      );
    }
    if (values["frontend-architecture"] !== undefined) {
      flags.frontendArchitecture = normalizeSupportedEnum(
        "frontendArchitecture",
        values["frontend-architecture"]
      );
    }
    if (values["backend-architecture"] !== undefined) {
      flags.backendArchitecture = normalizeSupportedEnum(
        "backendArchitecture",
        values["backend-architecture"]
      );
    }
    if (values.language !== undefined) {
      flags.language = normalizeSupportedEnum("language", values.language);
    }
    if (values["frontend-language"] !== undefined) {
      flags.frontendLanguage = normalizeSupportedEnum(
        "frontendLanguage",
        values["frontend-language"]
      );
    }
    if (values["backend-language"] !== undefined) {
      flags.backendLanguage = normalizeSupportedEnum(
        "backendLanguage",
        values["backend-language"]
      );
    }
    if (values.styling !== undefined) {
      flags.styling = normalizeSupportedEnum("styling", values.styling);
    }
    if (values.state !== undefined) {
      flags.state = normalizeSupportedEnum("state", values.state);
    }
    if (values.orm !== undefined) {
      flags.orm = normalizeSupportedEnum("orm", values.orm);
    }
    if (values["prisma-version"] !== undefined) {
      flags.prismaVersion = values["prisma-version"];
    }
    if (values.database !== undefined) {
      flags.database = normalizeSupportedEnum("database", values.database);
    }
    if (values.router !== undefined) {
      flags.router = Boolean(values.router);
    }
    if (values.axios !== undefined) {
      flags.axios = true;
    } else if (values["no-axios"] !== undefined) {
      flags.axios = false;
    }

    return {
      command: "create",
      topic: null,
      help: Boolean(values.help),
      flags,
      args: rest,
    };
  }

  throw new CliError(`Unknown command "${subcommand}".`, {
    hint: 'Run "rdk --help" to see available commands.',
  });
}

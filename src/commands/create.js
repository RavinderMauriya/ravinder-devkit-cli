import { installDependencies } from "../core/install-dependencies.js";
import {
  validateBackendOptions,
  validateCreateCommandArgs,
} from "../core/validate-options.js";
import { generateBackendProject } from "../generators/backend.generator.js";
import { promptBackendOptions } from "../prompts/backend.prompts.js";
import { CliError } from "../utils/errors.js";

/**
 * Return help text for the `create` command.
 *
 * @returns {string}
 */
export function getCreateHelpText() {
  return [
    "Usage:",
    "  rdk create <type> [project-name] [options]",
    "",
    "Arguments:",
    "  <type>          Project type: backend (implemented), frontend (not implemented yet), fullstack (not implemented yet)",
    "  [project-name]  Optional lowercase folder/package name (for example: my-api)",
    "",
    "Options:",
    "  -y, --yes                   Skip interactive prompts and use defaults (required in non-TTY)",
    "  --skip-install              Generate files without running npm install",
    "  --architecture <type>       Backend architecture: mvc (default) or modular",
    "  --language <lang>           Backend language: javascript (default) or typescript (Prisma only)",
    "  --orm <orm>                 Backend ORM: mongoose (default) or prisma",
    "  --prisma-version <version>  Prisma version: 7 or 8 (required when --orm prisma)",
    "  --database <db>             Backend database: mongodb (Mongoose) or postgresql (Prisma)",
    "  -h, --help                  Show help for the create command",
    "",
    "Project name rules:",
    "  - Lowercase letters, numbers, hyphens (-), underscores (_), or single dots (.)",
    '  - Must start and end with a letter or number (no spaces, paths, or "..")',
    "",
    "Examples:",
    "  npx rdk create backend",
    "  npx rdk create backend my-api --yes",
    "  npx rdk create backend my-api --architecture modular --yes",
    "  npx rdk create backend my-api --orm prisma --prisma-version 7 --yes",
    "  npx rdk create backend my-api --architecture mvc --language typescript --orm prisma --prisma-version 8 --yes",
    "  npx rdk create backend my-api --architecture modular --language typescript --orm prisma --prisma-version 8 --yes --skip-install",
  ].join("\n");
}

function printNextSteps({
  logger,
  projectName,
  targetDir,
  orm,
  prismaVersion,
  dependenciesInstalled,
}) {
  logger.plain("");
  logger.plain("Next steps:");
  logger.plain(`  cd ${projectName}`);
  if (!dependenciesInstalled) {
    logger.plain("  npm install");
  }
  if (orm === "prisma") {
    logger.plain(
      `  # Review .env (DATABASE_URL) for your PostgreSQL${prismaVersion === "8" ? " 15+" : ""} database`
    );
    logger.plain(
      prismaVersion === "8" ? "  npm run db:init" : "  npm run db:migrate"
    );
  } else {
    logger.plain(
      "  # Review or edit .env if needed (preconfigured with local defaults)"
    );
  }
  logger.plain("  npm run dev");
  logger.plain("");
  logger.plain(`Project path: ${targetDir}`);
}

async function handleBackendCreate(args, context) {
  const {
    flags = { yes: false, skipInstall: false },
    cwd = process.cwd(),
    logger,
    stdin = process.stdin,
    stdout = process.stdout,
    installRunner,
  } = context;

  const extraArgs = args.slice(2);
  if (extraArgs.length > 0) {
    await validateCreateCommandArgs(args, cwd);
  }

  const initialProjectName = args[1];
  let selection;

  if (flags.yes) {
    const validatedOptions = validateBackendOptions({
      architecture: flags.architecture,
      language: flags.language,
      orm: flags.orm,
      prismaVersion: flags.prismaVersion,
      database: flags.database,
      requirePrismaVersion: true,
    });
    const projectName = initialProjectName ?? "my-api";
    await validateCreateCommandArgs(["backend", projectName], cwd);
    selection = {
      confirmed: true,
      projectName,
      ...validatedOptions,
    };
  } else {
    if (!stdin?.isTTY) {
      throw new CliError(
        'Interactive prompts require a terminal (TTY). Pass "--yes" to use documented defaults.',
        {
          hint: 'Example: "rdk create backend my-api --yes".',
        }
      );
    }

    selection = await promptBackendOptions({
      initialProjectName: initialProjectName ?? null,
      initialArchitecture: flags.architecture ?? null,
      initialLanguage: flags.language ?? null,
      initialOrm: flags.orm ?? null,
      initialPrismaVersion: flags.prismaVersion ?? null,
      initialDatabase: flags.database ?? null,
      cwd,
      stdin,
      stdout,
    });

    if (!selection.confirmed) {
      logger.info("Project creation cancelled.");
      return 0;
    }
  }

  const ormLabel =
    selection.orm === "prisma"
      ? `prisma ${selection.prismaVersion}`
      : selection.orm;

  logger.plain("");
  logger.info(
    `Generating ${selection.projectName} (${selection.architecture.toUpperCase()} / ${selection.language} / ${ormLabel} / ${selection.database})...`
  );

  const generated = await generateBackendProject({
    projectName: selection.projectName,
    architecture: selection.architecture,
    language: selection.language,
    orm: selection.orm,
    prismaVersion: selection.prismaVersion,
    database: selection.database,
    cwd,
  });

  logger.success(
    `Created ${generated.files.length} files in ${generated.targetDir}`
  );

  if (flags.skipInstall) {
    logger.info("Skipped dependency installation (--skip-install).");
    printNextSteps({
      logger,
      projectName: generated.projectName,
      targetDir: generated.targetDir,
      orm: selection.orm,
      prismaVersion: selection.prismaVersion,
      dependenciesInstalled: false,
    });
    return 0;
  }

  logger.info("Installing dependencies with npm...");
  const installResult = await installDependencies(generated.targetDir, {
    runner: installRunner,
  });

  if (!installResult.ok) {
    logger.warn(
      "Project files were preserved, but dependency installation failed."
    );
    logger.error(
      installResult.error,
      `Run "npm install" inside "${generated.targetDir}" to complete installation.`
    );
    return 1;
  }

  logger.success("Dependencies installed successfully.");
  printNextSteps({
    logger,
    projectName: generated.projectName,
    targetDir: generated.targetDir,
    orm: selection.orm,
    prismaVersion: selection.prismaVersion,
    dependenciesInstalled: true,
  });

  return 0;
}

/**
 * Execute the `rdk create` command.
 *
 * @param {string[]} args
 * @param {{ help?: boolean, flags?: { yes: boolean, skipInstall: boolean, architecture?: string, language?: string, orm?: string, prismaVersion?: string, database?: string }, cwd?: string, logger: ReturnType<import("../utils/logger.js").createLogger>, stdin?: NodeJS.ReadableStream, stdout?: { write: (chunk: string) => unknown }, installRunner?: (targetDir: string) => Promise<void> }} context
 * @returns {Promise<number>}
 */
export async function handleCreateCommand(args, context) {
  const { help = false, cwd = process.cwd(), logger } = context;

  if (help) {
    logger.plain(getCreateHelpText());
    return 0;
  }

  if (args[0] === "backend") {
    return await handleBackendCreate(args, context);
  }

  const validated = await validateCreateCommandArgs(args, cwd);
  const unsupportedBackendFlags = [];
  if (context.flags?.architecture !== undefined) {
    unsupportedBackendFlags.push("--architecture");
  }
  if (context.flags?.language !== undefined) {
    unsupportedBackendFlags.push("--language");
  }
  if (context.flags?.orm !== undefined) {
    unsupportedBackendFlags.push("--orm");
  }
  if (context.flags?.prismaVersion !== undefined) {
    unsupportedBackendFlags.push("--prisma-version");
  }
  if (context.flags?.database !== undefined) {
    unsupportedBackendFlags.push("--database");
  }

  if (unsupportedBackendFlags.length > 0) {
    throw new CliError(
      `Backend option(s) ${unsupportedBackendFlags.join(", ")} are not supported for "${validated.type}" yet.`,
      {
        hint: `Run "rdk create backend" to use backend-specific options.`,
      }
    );
  }

  throw new CliError(
    `Project type "${validated.type}" is not implemented yet (planned for a future phase).`,
    {
      hint: 'Currently only "rdk create backend" is implemented (for example: rdk create backend my-api --yes).',
      exitCode: 1,
    }
  );
}

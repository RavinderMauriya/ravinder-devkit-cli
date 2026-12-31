import path from "node:path";
import { installDependencies } from "../core/install-dependencies.js";
import {
  validateBackendOptions,
  validateCreateCommandArgs,
  validateFrontendOptions,
  validateFullstackOptions,
} from "../core/validate-options.js";
import { generateBackendProject } from "../generators/backend.generator.js";
import { generateFrontendProject } from "../generators/frontend.generator.js";
import { generateFullstackProject } from "../generators/fullstack.generator.js";
import { promptBackendOptions } from "../prompts/backend.prompts.js";
import { promptFrontendOptions } from "../prompts/frontend.prompts.js";
import { promptFullstackOptions } from "../prompts/fullstack.prompts.js";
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
    "  <type>          Project type: backend (implemented), frontend (implemented - React MVC & Modular JS/TS), fullstack (implemented - React + Express)",
    "  [project-name]  Optional lowercase folder/package name (for example: my-api)",
    "",
    "Options:",
    "  -y, --yes                   Skip interactive prompts and use defaults (required in non-TTY)",
    "  --skip-install              Generate files without running npm install",
    "  --architecture <type>       Architecture: mvc (default) or modular",
    "  --frontend-architecture <t> Fullstack frontend architecture override: mvc or modular",
    "  --backend-architecture <t>  Fullstack backend architecture override: mvc or modular",
    "  --language <lang>           Language: javascript (default) or typescript (NodeNext TS on backend)",
    "  --frontend-language <lang>  Fullstack frontend language override: javascript or typescript",
    "  --backend-language <lang>   Fullstack backend language override: javascript or typescript",
    "  --styling <style>           Frontend styling: plain (default) or tailwind",
    "  --state <mode>              Frontend state management: none (default) or redux",
    "  --orm <orm>                 Backend ORM: mongoose (default for JS) or prisma (default for TS)",
    "  --prisma-version <version>  Prisma version: 7 or 8 (required when --orm prisma)",
    "  --database <db>             Backend database: mongodb (Mongoose) or postgresql (Prisma)",
    "  --router                    Include React Router in frontend projects (default off)",
    "  --axios                     Include Axios API client (off by default in frontend; on in fullstack)",
    "  --no-axios                  Disable Axios API client (fullstack opt-out)",
    "  -h, --help                  Show help for the create command",
    "",
    "Project name rules:",
    "  - Lowercase letters, numbers, hyphens (-), underscores (_), or single dots (.)",
    '  - Must start and end with a letter or number (no spaces, paths, or "..")',
    "",
    "Examples:",
    "  npx rdk create fullstack",
    "  npx rdk create fullstack my-app --yes",
    "  npx rdk create fullstack my-app --frontend-language typescript --backend-language javascript --yes",
    "  npx rdk create fullstack my-app --architecture modular --backend-language typescript --prisma-version 8 --yes",
    "  npx rdk create fullstack my-app --backend-language typescript --orm mongoose --yes",
    "  npx rdk create frontend",
    "  npx rdk create frontend my-frontend --yes",
    "  npx rdk create frontend my-frontend --architecture modular --styling tailwind --yes",
    "  npx rdk create frontend my-frontend --state redux --yes",
    "  npx rdk create frontend my-frontend --language typescript --router --axios --yes --skip-install",
    "  npx rdk create backend",
    "  npx rdk create backend my-api --yes",
    "  npx rdk create backend my-api --architecture modular --yes",
    "  npx rdk create backend my-api --language typescript --orm mongoose --yes",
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

function printFrontendNextSteps({
  logger,
  projectName,
  targetDir,
  dependenciesInstalled,
  axios = false,
}) {
  logger.plain("");
  logger.plain("Next steps:");
  logger.plain(`  cd ${projectName}`);
  if (!dependenciesInstalled) {
    logger.plain("  npm install");
  }
  if (axios) {
    logger.plain(
      "  # Review .env if needed (VITE_API_BASE_URL for Axios requests)"
    );
  }
  logger.plain("  npm run dev");
  logger.plain("");
  logger.plain(`Project path: ${targetDir}`);
}

function printFullstackNextSteps({
  logger,
  projectName,
  targetDir,
  orm,
  prismaVersion,
  axios,
  dependenciesInstalled,
}) {
  logger.plain("");
  logger.plain("Next steps:");
  logger.plain(`  cd ${projectName}`);
  if (!dependenciesInstalled) {
    logger.plain("  npm run install:all");
  }
  if (orm === "prisma") {
    logger.plain(
      `  # Review server/.env (DATABASE_URL, CORS_ORIGIN) for PostgreSQL${prismaVersion === "8" ? " 15+" : ""}`
    );
    logger.plain(
      prismaVersion === "8"
        ? "  npm --prefix server run db:init"
        : "  npm --prefix server run db:migrate"
    );
  } else {
    logger.plain(
      "  # Review server/.env (MONGODB_URI, CORS_ORIGIN) if needed"
    );
  }
  if (axios) {
    logger.plain(
      "  # client/.env sets VITE_API_BASE_URL=http://localhost:5000/api"
    );
  }
  logger.plain("  # Run in two terminals:");
  logger.plain("  npm run server");
  logger.plain("  npm run client");
  logger.plain("");
  logger.plain(`Project path: ${targetDir}`);
}

function collectFrontendOnlyFlags(flags = {}) {
  const unsupported = [];
  if (flags.styling !== undefined) {
    unsupported.push("--styling");
  }
  if (flags.state !== undefined) {
    unsupported.push("--state");
  }
  if (flags.router !== undefined) {
    unsupported.push("--router");
  }
  if (flags.axios !== undefined) {
    unsupported.push(flags.axios === false ? "--no-axios" : "--axios");
  }
  return unsupported;
}

function collectFullstackSpecificFlags(flags = {}) {
  const unsupported = [];
  if (flags.frontendArchitecture !== undefined) {
    unsupported.push("--frontend-architecture");
  }
  if (flags.backendArchitecture !== undefined) {
    unsupported.push("--backend-architecture");
  }
  if (flags.frontendLanguage !== undefined) {
    unsupported.push("--frontend-language");
  }
  if (flags.backendLanguage !== undefined) {
    unsupported.push("--backend-language");
  }
  return unsupported;
}

function collectBackendDatabaseFlags(flags = {}) {
  const unsupported = [];
  if (flags.orm !== undefined) {
    unsupported.push("--orm");
  }
  if (flags.prismaVersion !== undefined) {
    unsupported.push("--prisma-version");
  }
  if (flags.database !== undefined) {
    unsupported.push("--database");
  }
  return unsupported;
}

function collectBackendOnlyFlags(flags = {}) {
  const unsupported = [];
  if (flags.architecture !== undefined) {
    unsupported.push("--architecture");
  }
  if (flags.language !== undefined) {
    unsupported.push("--language");
  }
  return [...unsupported, ...collectBackendDatabaseFlags(flags)];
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

  const unsupportedFullstackFlags = collectFullstackSpecificFlags(flags);
  if (unsupportedFullstackFlags.length > 0) {
    throw new CliError(
      `Fullstack-specific option(s) ${unsupportedFullstackFlags.join(", ")} are not supported for "backend".`,
      {
        hint: 'Use "--architecture" and "--language" for "rdk create backend", or run "rdk create fullstack".',
      }
    );
  }

  const unsupportedFrontendFlags = collectFrontendOnlyFlags(flags);
  if (unsupportedFrontendFlags.length > 0) {
    throw new CliError(
      `Frontend option(s) ${unsupportedFrontendFlags.join(", ")} are not supported for "backend".`,
      {
        hint: 'Run "rdk create frontend" to use frontend-specific options.',
      }
    );
  }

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
    if (
      flags.architecture !== undefined ||
      flags.language !== undefined ||
      flags.orm !== undefined ||
      flags.prismaVersion !== undefined ||
      flags.database !== undefined
    ) {
      const normalizedLanguage =
        typeof flags.language === "string"
          ? flags.language.toLowerCase()
          : flags.language;
      const normalizedDatabase =
        typeof flags.database === "string"
          ? flags.database.toLowerCase()
          : flags.database;
      const impliedOrm =
        flags.orm !== undefined
          ? flags.orm
          : normalizedDatabase === "postgresql" ||
              normalizedDatabase === "mongodb"
            ? undefined
            : normalizedLanguage === "typescript" ||
                flags.prismaVersion !== undefined
              ? "prisma"
              : undefined;

      validateBackendOptions({
        architecture: flags.architecture,
        language: flags.language,
        orm: impliedOrm,
        prismaVersion: flags.prismaVersion,
        database: flags.database,
        requirePrismaVersion: false,
      });
    }

    if (initialProjectName !== undefined) {
      await validateCreateCommandArgs(["backend", initialProjectName], cwd);
    }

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

async function handleFrontendCreate(args, context) {
  const {
    flags = { yes: false, skipInstall: false },
    cwd = process.cwd(),
    logger,
    stdin = process.stdin,
    stdout = process.stdout,
    installRunner,
  } = context;

  const unsupportedFullstackFlags = collectFullstackSpecificFlags(flags);
  if (unsupportedFullstackFlags.length > 0) {
    throw new CliError(
      `Fullstack-specific option(s) ${unsupportedFullstackFlags.join(", ")} are not supported for "frontend".`,
      {
        hint: 'Use "--architecture" and "--language" for "rdk create frontend", or run "rdk create fullstack".',
      }
    );
  }

  const unsupportedBackendFlags = collectBackendDatabaseFlags(flags);
  if (unsupportedBackendFlags.length > 0) {
    throw new CliError(
      `Backend option(s) ${unsupportedBackendFlags.join(", ")} are not supported for "frontend".`,
      {
        hint: 'Run "rdk create backend" to configure backend database or ORM options.',
      }
    );
  }

  const extraArgs = args.slice(2);
  if (extraArgs.length > 0) {
    await validateCreateCommandArgs(args, cwd);
  }

  const initialProjectName = args[1];
  if (!flags.yes) {
    if (
      flags.architecture !== undefined ||
      flags.language !== undefined ||
      flags.styling !== undefined ||
      flags.state !== undefined ||
      flags.router !== undefined ||
      flags.axios !== undefined
    ) {
      validateFrontendOptions({
        architecture: flags.architecture,
        language: flags.language,
        styling: flags.styling,
        state: flags.state,
        router: flags.router,
        axios: flags.axios,
      });
    }

    if (initialProjectName !== undefined) {
      await validateCreateCommandArgs(["frontend", initialProjectName], cwd);
    }
  }

  let selection;

  if (flags.yes) {
    const validatedOptions = validateFrontendOptions({
      architecture: flags.architecture,
      language: flags.language,
      styling: flags.styling,
      state: flags.state,
      router: flags.router,
      axios: flags.axios,
    });
    const projectName = initialProjectName ?? "my-frontend";
    await validateCreateCommandArgs(["frontend", projectName], cwd);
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
          hint: 'Example: "rdk create frontend my-frontend --yes".',
        }
      );
    }

    selection = await promptFrontendOptions({
      initialProjectName: initialProjectName ?? null,
      initialArchitecture: flags.architecture ?? null,
      initialLanguage: flags.language ?? null,
      initialStyling: flags.styling ?? null,
      initialState: flags.state ?? null,
      initialRouter: flags.router ?? null,
      initialAxios: flags.axios ?? null,
      cwd,
      stdin,
      stdout,
    });

    if (!selection.confirmed) {
      logger.info("Project creation cancelled.");
      return 0;
    }
  }

  const optionalParts = [];
  if (selection.styling === "tailwind") {
    optionalParts.push("tailwind");
  }
  if (selection.state === "redux") {
    optionalParts.push("redux");
  }
  if (selection.router) {
    optionalParts.push("router");
  }
  if (selection.axios) {
    optionalParts.push("axios");
  }
  const optionalSuffix =
    optionalParts.length > 0 ? ` + ${optionalParts.join(" + ")}` : "";

  logger.plain("");
  logger.info(
    `Generating ${selection.projectName} (${selection.architecture.toUpperCase()} / ${selection.language}${optionalSuffix})...`
  );

  const generated = await generateFrontendProject({
    projectName: selection.projectName,
    architecture: selection.architecture,
    language: selection.language,
    styling: selection.styling,
    state: selection.state,
    router: selection.router,
    axios: selection.axios,
    cwd,
  });

  logger.success(
    `Created ${generated.files.length} files in ${generated.targetDir}`
  );

  if (flags.skipInstall) {
    logger.info("Skipped dependency installation (--skip-install).");
    printFrontendNextSteps({
      logger,
      projectName: generated.projectName,
      targetDir: generated.targetDir,
      dependenciesInstalled: false,
      axios: selection.axios,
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
  printFrontendNextSteps({
    logger,
    projectName: generated.projectName,
    targetDir: generated.targetDir,
    dependenciesInstalled: true,
    axios: selection.axios,
  });

  return 0;
}

async function handleFullstackCreate(args, context) {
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
    const validated = validateFullstackOptions({
      architecture: flags.architecture,
      frontendArchitecture: flags.frontendArchitecture,
      backendArchitecture: flags.backendArchitecture,
      language: flags.language,
      frontendLanguage: flags.frontendLanguage,
      backendLanguage: flags.backendLanguage,
      styling: flags.styling,
      state: flags.state,
      router: flags.router,
      axios: flags.axios ?? true,
      orm: flags.orm,
      prismaVersion: flags.prismaVersion,
      database: flags.database,
      requirePrismaVersion: true,
    });
    const projectName = initialProjectName ?? "my-fullstack";
    await validateCreateCommandArgs(["fullstack", projectName], cwd);
    selection = {
      confirmed: true,
      projectName,
      ...validated,
    };
  } else {
    if (
      flags.architecture !== undefined ||
      flags.frontendArchitecture !== undefined ||
      flags.backendArchitecture !== undefined ||
      flags.language !== undefined ||
      flags.frontendLanguage !== undefined ||
      flags.backendLanguage !== undefined ||
      flags.styling !== undefined ||
      flags.state !== undefined ||
      flags.router !== undefined ||
      flags.axios !== undefined ||
      flags.orm !== undefined ||
      flags.prismaVersion !== undefined ||
      flags.database !== undefined
    ) {
      validateFullstackOptions({
        architecture: flags.architecture,
        frontendArchitecture: flags.frontendArchitecture,
        backendArchitecture: flags.backendArchitecture,
        language: flags.language,
        frontendLanguage: flags.frontendLanguage,
        backendLanguage: flags.backendLanguage,
        styling: flags.styling,
        state: flags.state,
        router: flags.router,
        axios: flags.axios ?? true,
        orm: flags.orm,
        prismaVersion: flags.prismaVersion,
        database: flags.database,
        requirePrismaVersion: false,
      });
    }

    if (initialProjectName !== undefined) {
      await validateCreateCommandArgs(["fullstack", initialProjectName], cwd);
    }

    if (!stdin?.isTTY) {
      throw new CliError(
        'Interactive prompts require a terminal (TTY). Pass "--yes" to use documented defaults.',
        {
          hint: 'Example: "rdk create fullstack my-fullstack --yes".',
        }
      );
    }

    selection = await promptFullstackOptions({
      initialProjectName: initialProjectName ?? null,
      initialArchitecture: flags.architecture ?? null,
      initialFrontendArchitecture: flags.frontendArchitecture ?? null,
      initialBackendArchitecture: flags.backendArchitecture ?? null,
      initialLanguage: flags.language ?? null,
      initialFrontendLanguage: flags.frontendLanguage ?? null,
      initialBackendLanguage: flags.backendLanguage ?? null,
      initialStyling: flags.styling ?? null,
      initialState: flags.state ?? null,
      initialRouter: flags.router ?? null,
      initialAxios: flags.axios ?? null,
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
    selection.backend.orm === "prisma"
      ? `prisma ${selection.backend.prismaVersion}`
      : selection.backend.orm;

  logger.plain("");
  logger.info(
    `Generating ${selection.projectName} (client: ${selection.frontend.architecture.toUpperCase()}/${selection.frontend.language}, server: ${selection.backend.architecture.toUpperCase()}/${selection.backend.language}/${ormLabel})...`
  );

  const generated = await generateFullstackProject({
    projectName: selection.projectName,
    frontendArchitecture: selection.frontend.architecture,
    backendArchitecture: selection.backend.architecture,
    frontendLanguage: selection.frontend.language,
    backendLanguage: selection.backend.language,
    styling: selection.frontend.styling,
    state: selection.frontend.state,
    router: selection.frontend.router,
    axios: selection.frontend.axios,
    orm: selection.backend.orm,
    prismaVersion: selection.backend.prismaVersion,
    database: selection.backend.database,
    cwd,
  });

  logger.success(
    `Created ${generated.files.length} files in ${generated.targetDir}`
  );

  if (flags.skipInstall) {
    logger.info("Skipped dependency installation (--skip-install).");
    printFullstackNextSteps({
      logger,
      projectName: generated.projectName,
      targetDir: generated.targetDir,
      orm: selection.backend.orm,
      prismaVersion: selection.backend.prismaVersion,
      axios: selection.frontend.axios,
      dependenciesInstalled: false,
    });
    return 0;
  }

  const serverDir = path.join(generated.targetDir, "server");
  const clientDir = path.join(generated.targetDir, "client");

  logger.info("Installing server dependencies with npm...");
  const serverInstall = await installDependencies(serverDir, {
    runner: installRunner,
  });

  if (!serverInstall.ok) {
    logger.warn(
      `Project files were preserved, but dependency installation failed in "${serverDir}".`
    );
    logger.error(
      serverInstall.error,
      `Install server and client dependencies separately:\n  cd "${generated.targetDir}"\n  npm --prefix server install\n  npm --prefix client install`
    );
    return 1;
  }

  logger.info("Installing client dependencies with npm...");
  const clientInstall = await installDependencies(clientDir, {
    runner: installRunner,
  });

  if (!clientInstall.ok) {
    logger.warn(
      `Project files were preserved, but dependency installation failed in "${clientDir}".`
    );
    logger.error(
      clientInstall.error,
      `Server dependencies succeeded, but client installation failed. Run recovery commands inside "${generated.targetDir}":\n  npm --prefix server install\n  npm --prefix client install`
    );
    return 1;
  }

  logger.success("Server and client dependencies installed successfully.");
  printFullstackNextSteps({
    logger,
    projectName: generated.projectName,
    targetDir: generated.targetDir,
    orm: selection.backend.orm,
    prismaVersion: selection.backend.prismaVersion,
    axios: selection.frontend.axios,
    dependenciesInstalled: true,
  });

  return 0;
}

/**
 * Execute the `rdk create` command.
 *
 * @param {string[]} args
 * @param {{ help?: boolean, flags?: { yes: boolean, skipInstall: boolean, architecture?: string, frontendArchitecture?: string, backendArchitecture?: string, language?: string, frontendLanguage?: string, backendLanguage?: string, styling?: string, state?: string, orm?: string, prismaVersion?: string, database?: string, router?: boolean, axios?: boolean }, cwd?: string, logger: ReturnType<import("../utils/logger.js").createLogger>, stdin?: NodeJS.ReadableStream, stdout?: { write: (chunk: string) => unknown }, installRunner?: (targetDir: string) => Promise<void> }} context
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

  if (args[0] === "frontend") {
    return await handleFrontendCreate(args, context);
  }

  if (args[0] === "fullstack") {
    return await handleFullstackCreate(args, context);
  }

  const validated = await validateCreateCommandArgs(args, cwd);
  const unsupportedOptionFlags = [
    ...collectBackendOnlyFlags(context.flags),
    ...collectFrontendOnlyFlags(context.flags),
  ];

  if (unsupportedOptionFlags.length > 0) {
    throw new CliError(
      `Option(s) ${unsupportedOptionFlags.join(", ")} are not supported for "${validated.type}" yet.`,
      {
        hint: 'Run "rdk create frontend" or "rdk create backend" to use type-specific options.',
      }
    );
  }

  throw new CliError(
    `Project type "${validated.type}" is not implemented yet (planned for a future phase).`,
    {
      hint: 'Implemented project types: "frontend" (React MVC & Modular JS/TS), "backend" (Express), and "fullstack" (React + Express). Run "rdk create --help" for details.',
      exitCode: 1,
    }
  );
}

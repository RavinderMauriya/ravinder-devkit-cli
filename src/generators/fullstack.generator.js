import { fileURLToPath } from "node:url";
import { formatJsonPropertyBlock } from "../config/package-options.js";
import { generateProjectFromSources } from "../core/copy-template.js";
import { validateFullstackOptions } from "../core/validate-options.js";
import { validateProjectName } from "../utils/naming.js";
import { buildBackendTemplateSource } from "./backend.generator.js";
import { buildFrontendTemplateSource } from "./frontend.generator.js";

function buildRootScripts({ frontend, backend }) {
  const buildSteps = [];
  if (backend.language === "typescript") {
    buildSteps.push("npm --prefix server run build");
  }
  buildSteps.push("npm --prefix client run build");

  const scripts = {
    dev: "npm --prefix server run dev && npm --prefix client run dev",
    client: "npm --prefix client run dev",
    server: "npm --prefix server run dev",
    "install:client": "npm --prefix client install",
    "install:server": "npm --prefix server install",
    "install:all": "npm --prefix server install && npm --prefix client install",
    build: buildSteps.join(" && "),
  };

  if (frontend.language === "typescript") {
    scripts["typecheck:client"] = "npm --prefix client run typecheck";
  }

  return scripts;
}

function buildStackSummary({ frontend, backend }) {
  const ormLabel =
    backend.orm === "prisma" ? `Prisma ${backend.prismaVersion}` : "Mongoose";
  const clientParts = [
    frontend.architecture.toUpperCase(),
    frontend.language,
    frontend.styling,
    ...(frontend.state === "redux" ? ["redux"] : []),
    ...(frontend.router ? ["router"] : []),
    ...(frontend.axios ? ["axios"] : []),
  ];
  const serverParts = [
    backend.architecture.toUpperCase(),
    backend.language,
    ormLabel,
    backend.database,
    "cors",
  ];
  return `Client: ${clientParts.join(" / ")} | Server: ${serverParts.join(" / ")}`;
}

function buildEnvNotes({ frontend, backend }) {
  const dbEnvLine =
    backend.orm === "prisma"
      ? "DATABASE_URL=postgresql://postgres:postgres@localhost:5432/rdk"
      : "MONGODB_URI=mongodb://localhost:27017/rdk";
  const lines = [
    `- \`server/.env\`: preconfigured with \`PORT=5000\`, \`CORS_ORIGIN=http://localhost:5173\`, and \`${dbEnvLine}\``,
  ];
  if (frontend.axios) {
    lines.push(
      "- `client/.env`: preconfigured with `VITE_API_BASE_URL=http://localhost:5000/api`"
    );
  } else {
    lines.push(
      "- `client/`: generated without Axios (`--no-axios`), so no `client/.env` was created"
    );
  }
  return lines.join("\n");
}

function buildDatabaseNotes({ backend }) {
  if (backend.orm !== "prisma") {
    return "Ensure local MongoDB is running before starting `server/`.";
  }
  if (backend.prismaVersion === "8") {
    return [
      "```bash",
      "npm --prefix server run db:init",
      "```",
    ].join("\n");
  }
  return [
    "```bash",
    "npm --prefix server run db:migrate",
    "```",
  ].join("\n");
}

function buildExtraScriptNotes({ frontend }) {
  if (frontend.language !== "typescript") {
    return "";
  }
  return "- `npm run typecheck:client` — Run TypeScript typecheck in `client/`\n";
}

/**
 * Generate an atomic full-stack repository (`client/` + `server/` + root files)
 * by composing the existing frontend and backend generators.
 *
 * @param {{ projectName: string, architecture?: string, frontendArchitecture?: string, backendArchitecture?: string, language?: string, frontendLanguage?: string, backendLanguage?: string, styling?: string, state?: string, router?: boolean, axios?: boolean, orm?: string, prismaVersion?: string | null, database?: string, cwd?: string, _testHooks?: Parameters<typeof generateProjectFromSources>[0]["_testHooks"] }} options
 * @returns {Promise<{ projectName: string, targetDir: string, files: string[], frontend: ReturnType<typeof buildFrontendTemplateSource>["templateConfig"], backend: ReturnType<typeof buildBackendTemplateSource>["templateConfig"] }>}
 */
export async function generateFullstackProject({
  projectName,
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
  cwd = process.cwd(),
  _testHooks,
}) {
  const safeProjectName = validateProjectName(projectName);
  const validated = validateFullstackOptions({
    architecture,
    frontendArchitecture,
    backendArchitecture,
    language,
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

  const frontendSource = buildFrontendTemplateSource({
    projectName: safeProjectName,
    packageName: `${safeProjectName}-client`,
    ...validated.frontend,
  });
  const backendSource = buildBackendTemplateSource({
    projectName: safeProjectName,
    packageName: `${safeProjectName}-server`,
    ...validated.backend,
    cors: true,
  });

  const rootTemplateDir = fileURLToPath(
    new URL("../templates/fullstack", import.meta.url)
  );
  const rootScripts = buildRootScripts({
    frontend: validated.frontend,
    backend: validated.backend,
  });

  const rootVariables = {
    projectName: safeProjectName,
    scriptsJson: formatJsonPropertyBlock(rootScripts),
    stackSummary: buildStackSummary({
      frontend: validated.frontend,
      backend: validated.backend,
    }),
    envNotes: buildEnvNotes({
      frontend: validated.frontend,
      backend: validated.backend,
    }),
    databaseNotes: buildDatabaseNotes({ backend: validated.backend }),
    extraScriptNotes: buildExtraScriptNotes({ frontend: validated.frontend }),
  };

  const result = await generateProjectFromSources({
    sources: [
      {
        prefix: "",
        templateDir: rootTemplateDir,
        variables: rootVariables,
      },
      {
        prefix: "client",
        templateDir: frontendSource.templateDir,
        extraTemplateDirs: frontendSource.extraTemplateDirs,
        variables: frontendSource.variables,
      },
      {
        prefix: "server",
        templateDir: backendSource.templateDir,
        extraTemplateDirs: backendSource.extraTemplateDirs,
        variables: backendSource.variables,
      },
    ],
    baseDir: cwd,
    projectName: safeProjectName,
    _testHooks,
  });

  return {
    projectName: safeProjectName,
    targetDir: result.targetDir,
    files: result.files,
    frontend: frontendSource.templateConfig,
    backend: backendSource.templateConfig,
  };
}

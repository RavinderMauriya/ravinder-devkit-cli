import { fileURLToPath } from "node:url";
import {
  formatJsonPropertyBlock,
  getBackendTemplateConfig,
} from "../config/package-options.js";
import { generateProjectFromTemplate } from "../core/copy-template.js";
import { validateBackendOptions } from "../core/validate-options.js";
import { CliError } from "../utils/errors.js";

/**
 * Resolve validated backend template directories and rendering variables.
 *
 * @param {{ projectName: string, packageName?: string, architecture?: string, language?: string, orm?: string, prismaVersion?: string | null, database?: string, cors?: boolean }} options
 * @returns {{ templateDir: string, extraTemplateDirs: string[], variables: Record<string, string>, templateConfig: ReturnType<typeof getBackendTemplateConfig> }}
 */
export function buildBackendTemplateSource({
  projectName,
  packageName = projectName,
  architecture = "mvc",
  language = "javascript",
  orm = "mongoose",
  prismaVersion = null,
  database,
  cors = false,
}) {
  if (typeof cors !== "boolean") {
    throw new CliError(
      `Backend option "cors" must be a boolean (received ${typeof cors}).`
    );
  }

  const validatedOptions = validateBackendOptions({
    architecture,
    language,
    orm,
    prismaVersion,
    database,
  });
  const templateConfig = getBackendTemplateConfig({
    ...validatedOptions,
    cors,
  });
  const templateDir = fileURLToPath(
    new URL(`../templates/${templateConfig.templateSubdir}`, import.meta.url)
  );

  const middlewareIndent =
    templateConfig.orm === "prisma" || templateConfig.language === "typescript"
      ? "  "
      : "";

  const variables = {
    projectName: packageName,
    nodeEngine: templateConfig.nodeEngine,
    scriptsJson: formatJsonPropertyBlock(templateConfig.scripts),
    dependenciesJson: formatJsonPropertyBlock(templateConfig.dependencies),
    devDependenciesJson: formatJsonPropertyBlock(
      templateConfig.devDependencies
    ),
    expressVersion: templateConfig.dependencies.express,
    dotenvVersion: templateConfig.dependencies.dotenv,
    startScript: templateConfig.scripts.start,
    devScript: templateConfig.scripts.dev,
    corsImport: cors ? 'import cors from "cors";\n' : "",
    corsMiddleware: cors
      ? `app.use(cors({ origin: process.env.CORS_ORIGIN?.trim() || "http://localhost:5173" }));\n${middlewareIndent}`
      : "",
    corsEnvVars: cors ? "CORS_ORIGIN=http://localhost:5173\n" : "",
    ...(templateConfig.dependencies.mongoose
      ? { mongooseVersion: templateConfig.dependencies.mongoose }
      : {}),
  };

  return {
    templateDir,
    extraTemplateDirs: [],
    variables,
    templateConfig,
  };
}

/**
 * Generate an Express backend project from the validated template configuration.
 *
 * @param {{ projectName: string, architecture?: string, language?: string, orm?: string, prismaVersion?: string | null, database?: string, cors?: boolean, cwd?: string, _testHooks?: Parameters<typeof generateProjectFromTemplate>[0]["_testHooks"] }} options
 * @returns {Promise<{ projectName: string, targetDir: string, files: string[], templateConfig: ReturnType<typeof getBackendTemplateConfig> }>}
 */
export async function generateBackendProject({
  projectName,
  architecture = "mvc",
  language = "javascript",
  orm = "mongoose",
  prismaVersion = null,
  database,
  cors = false,
  cwd = process.cwd(),
  _testHooks,
}) {
  const source = buildBackendTemplateSource({
    projectName,
    architecture,
    language,
    orm,
    prismaVersion,
    database,
    cors,
  });

  const result = await generateProjectFromTemplate({
    templateDir: source.templateDir,
    baseDir: cwd,
    projectName,
    variables: source.variables,
    _testHooks,
  });

  return {
    projectName,
    targetDir: result.targetDir,
    files: result.files,
    templateConfig: source.templateConfig,
  };
}

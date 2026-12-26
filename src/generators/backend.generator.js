import { fileURLToPath } from "node:url";
import {
  formatJsonPropertyBlock,
  getBackendTemplateConfig,
} from "../config/package-options.js";
import { generateProjectFromTemplate } from "../core/copy-template.js";
import { validateBackendOptions } from "../core/validate-options.js";

/**
 * Generate an Express backend project from the validated template configuration.
 *
 * @param {{ projectName: string, architecture?: string, language?: string, orm?: string, prismaVersion?: string | null, database?: string, cwd?: string, _testHooks?: Parameters<typeof generateProjectFromTemplate>[0]["_testHooks"] }} options
 * @returns {Promise<{ projectName: string, targetDir: string, files: string[], templateConfig: ReturnType<typeof getBackendTemplateConfig> }>}
 */
export async function generateBackendProject({
  projectName,
  architecture = "mvc",
  language = "javascript",
  orm = "mongoose",
  prismaVersion = null,
  database,
  cwd = process.cwd(),
  _testHooks,
}) {
  const validatedOptions = validateBackendOptions({
    architecture,
    language,
    orm,
    prismaVersion,
    database,
  });
  const templateConfig = getBackendTemplateConfig(validatedOptions);
  const templateDir = fileURLToPath(
    new URL(`../templates/${templateConfig.templateSubdir}`, import.meta.url)
  );

  const variables = {
    projectName,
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
    ...(templateConfig.dependencies.mongoose
      ? { mongooseVersion: templateConfig.dependencies.mongoose }
      : {}),
  };

  const result = await generateProjectFromTemplate({
    templateDir,
    baseDir: cwd,
    projectName,
    variables,
    _testHooks,
  });

  return {
    projectName,
    targetDir: result.targetDir,
    files: result.files,
    templateConfig,
  };
}

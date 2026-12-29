import { constants as fsConstants } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { CliError } from "../utils/errors.js";
import {
  ensureSafeDestination,
  inspectDestination,
} from "../utils/file-system.js";
import { validateProjectName } from "../utils/naming.js";
import {
  renderTemplate,
  resolveTargetRelativePath,
  shouldRenderTemplate,
} from "./render-template.js";

function assertPathInsideRoot(rootDir, candidatePath) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedCandidate = path.resolve(candidatePath);
  const relative = path.relative(resolvedRoot, resolvedCandidate);

  if (
    !relative ||
    relative === "." ||
    relative === ".." ||
    relative.startsWith(`..${path.sep}`) ||
    relative.startsWith("../") ||
    path.isAbsolute(relative)
  ) {
    throw new CliError(
      `Refusing path "${resolvedCandidate}" outside target root "${resolvedRoot}".`
    );
  }
}

async function collectTemplateFiles(templateRoot, currentDir = templateRoot) {
  const entries = await fs.readdir(currentDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  const collected = [];

  for (const entry of entries) {
    const entryPath = path.join(currentDir, entry.name);
    const stat = await fs.lstat(entryPath);

    if (stat.isSymbolicLink()) {
      throw new CliError(
        `Template directory contains an unsupported symbolic link: "${entryPath}".`
      );
    }

    if (stat.isDirectory()) {
      const nested = await collectTemplateFiles(templateRoot, entryPath);
      collected.push(...nested);
      continue;
    }

    if (stat.isFile()) {
      const rawRelative = path.relative(templateRoot, entryPath);
      const templateRelativePath = rawRelative.split(path.sep).join("/");
      const targetRelativePath = resolveTargetRelativePath(templateRelativePath);

      if (
        !targetRelativePath ||
        targetRelativePath.startsWith("/") ||
        targetRelativePath.split("/").includes("..")
      ) {
        throw new CliError(
          `Unsafe template relative path "${targetRelativePath}".`
        );
      }

      collected.push({
        sourcePath: entryPath,
        templateRelativePath,
        targetRelativePath,
      });
    }
  }

  return collected;
}

async function stageTemplateFiles({ stagingDir, fileEntries, variables = {} }) {
  const stagingStat = await fs.lstat(stagingDir);
  if (stagingStat.isSymbolicLink() || !stagingStat.isDirectory()) {
    throw new CliError(`Invalid staging directory "${stagingDir}".`);
  }

  const stagedFiles = [];

  for (const entry of fileEntries) {
    const stagedPath = path.resolve(
      stagingDir,
      ...entry.targetRelativePath.split("/")
    );
    assertPathInsideRoot(stagingDir, stagedPath);

    await fs.mkdir(path.dirname(stagedPath), { recursive: true });

    if (shouldRenderTemplate(entry.templateRelativePath)) {
      const raw = await fs.readFile(entry.sourcePath, "utf8");
      const rendered = renderTemplate(raw, entry.variables ?? variables);

      if (path.posix.basename(entry.targetRelativePath) === "package.json") {
        try {
          JSON.parse(rendered);
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          throw new CliError(
            `Generated package.json is not valid JSON: ${reason}`
          );
        }
      }

      await fs.writeFile(stagedPath, rendered, {
        encoding: "utf8",
        flag: "wx",
      });
    } else {
      await fs.copyFile(
        entry.sourcePath,
        stagedPath,
        fsConstants.COPYFILE_EXCL
      );
    }

    stagedFiles.push({
      stagedPath,
      targetRelativePath: entry.targetRelativePath,
    });
  }

  return stagedFiles;
}

function collectOrderedSubdirectories(stagedFiles) {
  const dirSet = new Set();

  for (const { targetRelativePath } of stagedFiles) {
    const segments = targetRelativePath.split("/");
    for (let i = 1; i < segments.length; i += 1) {
      dirSet.add(segments.slice(0, i).join("/"));
    }
  }

  return [...dirSet].sort((a, b) => {
    const depthDiff = a.split("/").length - b.split("/").length;
    return depthDiff !== 0 ? depthDiff : a.localeCompare(b);
  });
}

async function rollbackCreatedEntries({ createdFiles, createdDirs }) {
  const rollbackErrors = [];

  for (const filePath of [...createdFiles].reverse()) {
    try {
      const stat = await fs.lstat(filePath);
      if (!stat.isFile() || stat.isSymbolicLink()) {
        rollbackErrors.push(
          `Skipped removing non-regular file "${filePath}".`
        );
        continue;
      }
      await fs.unlink(filePath);
    } catch (error) {
      if (!(error && typeof error === "object" && error.code === "ENOENT")) {
        const reason = error instanceof Error ? error.message : String(error);
        rollbackErrors.push(`Could not unlink "${filePath}": ${reason}`);
      }
    }
  }

  for (const dirPath of [...createdDirs].reverse()) {
    try {
      // Use non-recursive rmdir so untracked files created by another process are never deleted.
      await fs.rmdir(dirPath);
    } catch (error) {
      if (!(error && typeof error === "object" && error.code === "ENOENT")) {
        const reason = error instanceof Error ? error.message : String(error);
        rollbackErrors.push(`Could not remove directory "${dirPath}": ${reason}`);
      }
    }
  }

  return rollbackErrors;
}

async function commitIntoExistingEmptyDirectory({
  targetDir,
  stagedFiles,
  copyFileImpl = fs.copyFile,
  mkdirImpl = fs.mkdir,
}) {
  const preCommitStatus = await inspectDestination(targetDir);
  if (
    preCommitStatus.isSymbolicLink ||
    !preCommitStatus.exists ||
    !preCommitStatus.isDirectory ||
    !preCommitStatus.isEmpty
  ) {
    throw new CliError(
      `Refusing to commit into "${targetDir}" because destination state changed concurrently.`,
      {
        hint: "Ensure the target directory is still an empty non-symlink directory and retry.",
      }
    );
  }

  const orderedSubdirs = collectOrderedSubdirectories(stagedFiles);
  const createdDirs = [];
  const createdFiles = [];

  try {
    for (const relDir of orderedSubdirs) {
      const destSubdir = path.resolve(targetDir, ...relDir.split("/"));
      assertPathInsideRoot(targetDir, destSubdir);
      await mkdirImpl(destSubdir);
      createdDirs.push(destSubdir);
    }

    for (const { stagedPath, targetRelativePath } of stagedFiles) {
      const destFile = path.resolve(
        targetDir,
        ...targetRelativePath.split("/")
      );
      assertPathInsideRoot(targetDir, destFile);
      await copyFileImpl(stagedPath, destFile, fsConstants.COPYFILE_EXCL);
      createdFiles.push(destFile);
    }
  } catch (error) {
    const rollbackErrors = await rollbackCreatedEntries({
      createdFiles,
      createdDirs,
    });
    const reason = error instanceof Error ? error.message : String(error);
    const rollbackNote =
      rollbackErrors.length > 0
        ? ` Rollback notes: ${rollbackErrors.join(" ")}`
        : "";
    throw new CliError(
      `Failed while writing generated files into "${targetDir}": ${reason}.${rollbackNote}`,
      {
        hint: "Pre-existing directories and any untracked files were preserved.",
      }
    );
  }
}

function normalizeSourcePrefix(prefix = "") {
  if (typeof prefix !== "string") {
    throw new CliError("Template source prefix must be a string.");
  }

  const trimmed = prefix.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (trimmed.length === 0) {
    return "";
  }

  const segments = trimmed.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === "..")) {
    throw new CliError(`Invalid template source prefix "${prefix}".`);
  }

  return segments.join("/");
}

/**
 * Generate a project safely from multiple template sources (e.g. root + client + server)
 * into baseDir/projectName using single-root atomic staging and rollback.
 *
 * @param {{ sources: Array<{ prefix?: string, templateDir: string, extraTemplateDirs?: string[], variables?: Record<string, string> }>, baseDir: string, projectName: string, _testHooks?: { afterStage?: (info: { stagingDir: string, targetDir: string }) => Promise<void> | void, copyFileImpl?: typeof fs.copyFile, mkdirImpl?: typeof fs.mkdir, renameImpl?: typeof fs.rename, rmImpl?: typeof fs.rm } }} options
 * @returns {Promise<{ baseDir: string, targetDir: string, files: string[] }>}
 */
export async function generateProjectFromSources({
  sources,
  baseDir,
  projectName,
  _testHooks = {},
}) {
  if (!Array.isArray(sources) || sources.length === 0) {
    throw new CliError("At least one template source is required.");
  }

  const safeName = validateProjectName(projectName);
  const destination = await ensureSafeDestination(baseDir, safeName);

  const entryMap = new Map();
  for (const source of sources) {
    const prefix = normalizeSourcePrefix(source.prefix ?? "");
    const sourceVariables = source.variables ?? {};
    const dirs = [source.templateDir, ...(source.extraTemplateDirs ?? [])];

    for (const dir of dirs) {
      const dirEntries = await collectTemplateFiles(dir);
      for (const entry of dirEntries) {
        const targetRelativePath = prefix
          ? `${prefix}/${entry.targetRelativePath}`
          : entry.targetRelativePath;
        entryMap.set(targetRelativePath, {
          ...entry,
          targetRelativePath,
          variables: sourceVariables,
        });
      }
    }
  }

  const fileEntries = [...entryMap.values()].sort((a, b) =>
    a.targetRelativePath.localeCompare(b.targetRelativePath)
  );

  const stagingDir = await fs.mkdtemp(
    path.join(destination.baseDir, ".rdk-stage-")
  );

  let primaryError = null;

  try {
    const stagedFiles = await stageTemplateFiles({
      stagingDir,
      fileEntries,
    });

    if (typeof _testHooks.afterStage === "function") {
      await _testHooks.afterStage({
        stagingDir,
        targetDir: destination.targetDir,
      });
    }

    if (!destination.exists) {
      const currentStatus = await inspectDestination(destination.targetDir);
      if (currentStatus.exists) {
        throw new CliError(
          `Refusing to create "${destination.targetDir}" because an entry appeared concurrently before commit.`,
          {
            hint: "Inspect the destination and retry with a clean target.",
          }
        );
      }

      const renameImpl = _testHooks.renameImpl ?? fs.rename;
      try {
        await renameImpl(stagingDir, destination.targetDir);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new CliError(
          `Failed to finalize project directory "${destination.targetDir}": ${reason}`
        );
      }
    } else {
      await commitIntoExistingEmptyDirectory({
        targetDir: destination.targetDir,
        stagedFiles,
        copyFileImpl: _testHooks.copyFileImpl,
        mkdirImpl: _testHooks.mkdirImpl,
      });
    }

    return {
      baseDir: destination.baseDir,
      targetDir: destination.targetDir,
      files: stagedFiles.map((entry) => entry.targetRelativePath),
    };
  } catch (error) {
    primaryError = error;
    throw error;
  } finally {
    const rmImpl = _testHooks.rmImpl ?? fs.rm;
    try {
      await rmImpl(stagingDir, { recursive: true, force: true });
    } catch (cleanupError) {
      const cleanupMessage =
        cleanupError instanceof Error ? cleanupError.message : String(cleanupError);
      if (primaryError !== null) {
        if (primaryError instanceof Error) {
          primaryError.message = `${primaryError.message} (Staging cleanup warning: ${cleanupMessage})`;
        }
      } else {
        throw new CliError(
          `Project generation completed, but temporary staging cleanup failed at "${stagingDir}": ${cleanupMessage}`,
          {
            hint: `You may safely delete "${stagingDir}" manually.`,
          }
        );
      }
    }
  }
}

/**
 * Generate a project safely from templateDir (and optional override directories) into baseDir/projectName using staging + atomic/exclusive commit.
 *
 * @param {{ templateDir: string, extraTemplateDirs?: string[], baseDir: string, projectName: string, variables?: Record<string, string>, _testHooks?: { afterStage?: (info: { stagingDir: string, targetDir: string }) => Promise<void> | void, copyFileImpl?: typeof fs.copyFile, mkdirImpl?: typeof fs.mkdir, renameImpl?: typeof fs.rename, rmImpl?: typeof fs.rm } }} options
 * @returns {Promise<{ baseDir: string, targetDir: string, files: string[] }>}
 */
export async function generateProjectFromTemplate({
  templateDir,
  extraTemplateDirs = [],
  baseDir,
  projectName,
  variables = {},
  _testHooks = {},
}) {
  return generateProjectFromSources({
    sources: [
      {
        prefix: "",
        templateDir,
        extraTemplateDirs,
        variables,
      },
    ],
    baseDir,
    projectName,
    _testHooks,
  });
}

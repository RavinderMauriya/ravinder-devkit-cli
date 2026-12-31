import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { PassThrough } from "node:stream";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { handleCreateCommand } from "../src/commands/create.js";
import { compatibility } from "../src/config/compatibility.js";
import { installDependencies } from "../src/core/install-dependencies.js";
import {
  renderTemplate,
  resolveTargetRelativePath,
  shouldRenderTemplate,
} from "../src/core/render-template.js";
import { validateBackendOptions } from "../src/core/validate-options.js";
import { generateBackendProject } from "../src/generators/backend.generator.js";
import { promptBackendOptions } from "../src/prompts/backend.prompts.js";
import { CliError } from "../src/utils/errors.js";
import { createLogger } from "../src/utils/logger.js";

const execFileAsync = promisify(execFile);
const MYBED_DIR = fileURLToPath(new URL("./mybed", import.meta.url));

async function createTestRunDir(prefix) {
  await fs.mkdir(MYBED_DIR, { recursive: true });
  return fs.mkdtemp(path.join(MYBED_DIR, prefix));
}

async function cleanupTestRunDir(runDir) {
  if (!runDir) {
    return;
  }
  const resolvedRoot = path.resolve(MYBED_DIR);
  const resolvedTarget = path.resolve(runDir);
  const rel = path.relative(resolvedRoot, resolvedTarget);
  if (
    !rel ||
    rel === "." ||
    rel.startsWith("..") ||
    rel.includes("/") ||
    rel.includes("\\") ||
    path.isAbsolute(rel)
  ) {
    throw new Error(`Refusing unsafe test cleanup outside mybed: ${resolvedTarget}`);
  }
  await fs.rm(resolvedTarget, { recursive: true, force: true });
}

const EXPECTED_BACKEND_FILES = [
  ".env",
  ".env.example",
  ".gitignore",
  "package.json",
  "README.md",
  "src/config/database.js",
  "src/controllers/health.controller.js",
  "src/controllers/user.controller.js",
  "src/index.js",
  "src/middlewares/logger.js",
  "src/models/user.model.js",
  "src/routes/health.routes.js",
  "src/routes/index.js",
  "src/routes/user.routes.js",
  "src/services/health.service.js",
  "src/services/user.service.js",
  "src/utils/AppError.js",
  "src/utils/asyncHandler.js",
].sort();

function createMockInputStream(lines, { isTTY = true } = {}) {
  const input = new PassThrough();
  input.isTTY = isTTY;

  queueMicrotask(() => {
    for (const line of lines) {
      input.write(`${line}\n`);
    }
    input.end();
  });

  return input;
}

function createMemoryOutput() {
  let content = "";
  return {
    stream: {
      write(chunk) {
        content += chunk;
      },
    },
    read() {
      return content;
    },
  };
}

test("renderTemplate replaces known variables and maps tmpl files", () => {
  assert.equal(
    renderTemplate("name={{projectName}}, keep={{unknown}}", {
      projectName: "my-api",
    }),
    "name=my-api, keep={{unknown}}"
  );
  assert.equal(shouldRenderTemplate("package.json.tmpl"), true);
  assert.equal(shouldRenderTemplate("env.tmpl"), true);
  assert.equal(shouldRenderTemplate("gitignore.tmpl"), true);
  assert.equal(shouldRenderTemplate(".env.example"), true);
  assert.equal(shouldRenderTemplate("README.md"), true);
  assert.equal(shouldRenderTemplate("src/index.js"), false);
  assert.equal(resolveTargetRelativePath("package.json.tmpl"), "package.json");
  assert.equal(resolveTargetRelativePath("env.tmpl"), ".env");
  assert.equal(resolveTargetRelativePath("gitignore.tmpl"), ".gitignore");
  assert.equal(resolveTargetRelativePath("src/index.js"), "src/index.js");
});

test("validateBackendOptions accepts mvc and modular Mongoose defaults and rejects unsupported combinations", () => {
  assert.deepEqual(
    validateBackendOptions({
      architecture: "mvc",
      language: "javascript",
      orm: "mongoose",
      database: "mongodb",
    }),
    {
      architecture: "mvc",
      language: "javascript",
      orm: "mongoose",
      prismaVersion: null,
      database: "mongodb",
    }
  );

  assert.deepEqual(
    validateBackendOptions({
      architecture: "modular",
      language: "javascript",
      orm: "mongoose",
      database: "mongodb",
    }),
    {
      architecture: "modular",
      language: "javascript",
      orm: "mongoose",
      prismaVersion: null,
      database: "mongodb",
    }
  );

  assert.throws(
    () => validateBackendOptions({ architecture: "clean" }),
    CliError
  );
  assert.throws(
    () => validateBackendOptions({ language: "typescript" }),
    CliError
  );
  assert.throws(() => validateBackendOptions({ database: "mongoose" }), CliError);
  assert.throws(() => validateBackendOptions({ database: "postgresql" }), CliError);
});

test("generateBackendProject creates complete valid Express MVC + Mongoose project", async () => {
  const rootTemp = await createTestRunDir("rdk backend gen ");
  try {
    const result = await generateBackendProject({
      projectName: "my-api",
      cwd: rootTemp,
    });

    assert.deepEqual([...result.files].sort(), EXPECTED_BACKEND_FILES);

    const parentEntries = await fs.readdir(rootTemp);
    assert.deepEqual(parentEntries, ["my-api"]);

    const pkg = JSON.parse(
      await fs.readFile(path.join(result.targetDir, "package.json"), "utf8")
    );
    assert.equal(pkg.name, "my-api");
    assert.equal(pkg.main, "src/index.js");
    assert.equal(pkg.type, "module");
    assert.equal(pkg.engines.node, ">=20.19.0");
    assert.deepEqual(pkg.scripts, {
      start: "node src/index.js",
      dev: "node --watch src/index.js",
    });
    assert.deepEqual(pkg.dependencies, {
      dotenv: compatibility.packages.dotenv.version,
      express: compatibility.packages.express.version,
      mongoose: compatibility.packages.mongoose.version,
    });

    const gitignore = await fs.readFile(
      path.join(result.targetDir, ".gitignore"),
      "utf8"
    );
    const gitignoreLines = gitignore
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const envWildcardIdx = gitignoreLines.indexOf(".env.*");
    const envExampleAllowIdx = gitignoreLines.indexOf("!.env.example");
    assert.ok(gitignoreLines.includes(".env"));
    assert.ok(envWildcardIdx !== -1);
    assert.ok(envExampleAllowIdx > envWildcardIdx);

    const expectedEnv = [
      "PORT=5000",
      "NODE_ENV=development",
      "MONGODB_URI=mongodb://localhost:27017/rdk",
      "",
    ].join("\n");

    const envFile = await fs.readFile(path.join(result.targetDir, ".env"), "utf8");
    const envExample = await fs.readFile(
      path.join(result.targetDir, ".env.example"),
      "utf8"
    );
    assert.equal(envFile.replace(/\r\n/g, "\n"), expectedEnv);
    assert.equal(envExample.replace(/\r\n/g, "\n"), expectedEnv);

    const generatedReadme = await fs.readFile(
      path.join(result.targetDir, "README.md"),
      "utf8"
    );
    assert.match(generatedReadme, />=20\.19\.0/);
    assert.match(generatedReadme, /\/api\/health\/live/);
    assert.match(generatedReadme, /\/api\/health/);
    assert.match(generatedReadme, /connectDB\(\)/);
    assert.match(generatedReadme, /src\/index\.js/);
    assert.match(generatedReadme, /src\/middlewares\/logger\.js/);
    assert.doesNotMatch(generatedReadme, /server\.js/);
    assert.doesNotMatch(generatedReadme, /config\/config\.js/);
    assert.doesNotMatch(generatedReadme, /error\.middleware\.js/);
    assert.doesNotMatch(generatedReadme, /not-found\.middleware\.js/);
    assert.doesNotMatch(generatedReadme, /cp \.env\.example \.env/);

    for (const removedRel of [
      "src/server.js",
      "src/config/config.js",
      "src/middlewares/error.middleware.js",
      "src/middlewares/not-found.middleware.js",
      "src/app.js",
      "src/config/env.js",
    ]) {
      await assert.rejects(
        () => fs.stat(path.join(result.targetDir, removedRel)),
        { code: "ENOENT" }
      );
    }

    const middlewareEntries = await fs.readdir(
      path.join(result.targetDir, "src/middlewares")
    );
    assert.deepEqual(middlewareEntries, ["logger.js"]);

    const loggerSource = await fs.readFile(
      path.join(result.targetDir, "src/middlewares/logger.js"),
      "utf8"
    );
    assert.match(loggerSource, /export default function requestLogger/);
    assert.match(loggerSource, /req\.originalUrl/);
    assert.match(loggerSource, /req\.method/);
    assert.match(loggerSource, /req\.body/);

    const dbSource = await fs.readFile(
      path.join(result.targetDir, "src/config/database.js"),
      "utf8"
    );
    assert.match(dbSource, /export async function connectDB\(/);

    const userCtrlSource = await fs.readFile(
      path.join(result.targetDir, "src/controllers/user.controller.js"),
      "utf8"
    );
    assert.match(userCtrlSource, /asyncHandler/);

    const indexSource = await fs.readFile(
      path.join(result.targetDir, "src/index.js"),
      "utf8"
    );
    const jsonIdx = indexSource.indexOf("app.use(express.json())");
    const urlencodedIdx = indexSource.indexOf("app.use(express.urlencoded(");
    const loggerIdx = indexSource.indexOf("app.use(requestLogger)");
    assert.ok(jsonIdx !== -1 && urlencodedIdx !== -1 && loggerIdx !== -1);
    assert.ok(jsonIdx < loggerIdx && urlencodedIdx < loggerIdx);

    const startMarker = "async function startServer() {";
    const startFnIdx = indexSource.indexOf(startMarker);
    const invokeIdx = indexSource.indexOf("startServer();");
    assert.ok(startFnIdx !== -1 && invokeIdx !== -1 && startFnIdx < invokeIdx);

    const startServerBody = indexSource.slice(startFnIdx, invokeIdx);
    const connectIdx = startServerBody.indexOf("await connectDB(mongoUri)");
    const listenIdx = startServerBody.indexOf("await listenAsync(app, port)");
    assert.ok(connectIdx !== -1 && listenIdx !== -1 && connectIdx < listenIdx);
    assert.doesNotMatch(startServerBody, /\.listen\(/);

    const jsFiles = result.files.filter((rel) => rel.endsWith(".js"));
    for (const relPath of jsFiles) {
      await execFileAsync(process.execPath, [
        "--check",
        path.join(result.targetDir, ...relPath.split("/")),
      ]);
    }
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("generateBackendProject succeeds inside an existing empty directory", async () => {
  const rootTemp = await createTestRunDir("rdk-empty-target-");
  try {
    const emptyTarget = path.join(rootTemp, "existing-empty");
    await fs.mkdir(emptyTarget);

    const result = await generateBackendProject({
      projectName: "existing-empty",
      cwd: rootTemp,
    });

    assert.deepEqual([...result.files].sort(), EXPECTED_BACKEND_FILES);
    const parentEntries = await fs.readdir(rootTemp);
    assert.deepEqual(parentEntries, ["existing-empty"]);
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("generateBackendProject rejects traversal, reserved names, and symlinks", async () => {
  const rootTemp = await createTestRunDir("rdk-sec-gen-");
  const symlinkType = process.platform === "win32" ? "junction" : "dir";

  try {
    await assert.rejects(
      () => generateBackendProject({ projectName: "../escape", cwd: rootTemp }),
      CliError
    );
    await assert.rejects(
      () => generateBackendProject({ projectName: "con", cwd: rootTemp }),
      CliError
    );

    const outsideDir = path.join(rootTemp, "outside");
    const workspace = path.join(rootTemp, "workspace");
    await fs.mkdir(outsideDir);
    await fs.mkdir(workspace);

    const liveLink = path.join(workspace, "linked-api");
    await fs.symlink(outsideDir, liveLink, symlinkType);
    await assert.rejects(
      () => generateBackendProject({ projectName: "linked-api", cwd: workspace }),
      (error) => error instanceof CliError && /symbolic link/.test(error.message)
    );

    const deletedTarget = path.join(rootTemp, "deleted-target");
    await fs.mkdir(deletedTarget);
    const danglingLink = path.join(workspace, "dangling-api");
    await fs.symlink(deletedTarget, danglingLink, symlinkType);
    await fs.rm(deletedTarget, { recursive: true, force: true });

    await assert.rejects(
      () =>
        generateBackendProject({ projectName: "dangling-api", cwd: workspace }),
      (error) => error instanceof CliError && /symbolic link/.test(error.message)
    );
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("generateBackendProject aborts cleanly if target appears concurrently during staging", async () => {
  const rootTemp = await createTestRunDir("rdk-toctou-");
  try {
    await assert.rejects(
      () =>
        generateBackendProject({
          projectName: "raced-api",
          cwd: rootTemp,
          _testHooks: {
            async afterStage({ targetDir }) {
              await fs.mkdir(targetDir);
              await fs.writeFile(
                path.join(targetDir, "user-file.txt"),
                "important",
                "utf8"
              );
            },
          },
        }),
      (error) =>
        error instanceof CliError && /appeared concurrently/.test(error.message)
    );

    const parentEntries = await fs.readdir(rootTemp);
    assert.deepEqual(parentEntries, ["raced-api"]);
    const userContent = await fs.readFile(
      path.join(rootTemp, "raced-api", "user-file.txt"),
      "utf8"
    );
    assert.equal(userContent, "important");
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("rolls back only RDK-created files in existing empty dir without deleting pre-existing dir or untracked files", async () => {
  const rootTemp = await createTestRunDir("rdk-rollback-");
  try {
    const cleanTarget = path.join(rootTemp, "clean-empty");
    await fs.mkdir(cleanTarget);

    let copyCount = 0;
    await assert.rejects(
      () =>
        generateBackendProject({
          projectName: "clean-empty",
          cwd: rootTemp,
          _testHooks: {
            async copyFileImpl(src, dest, mode) {
              copyCount += 1;
              if (copyCount === 6) {
                throw new Error("Simulated disk write failure");
              }
              return fs.copyFile(src, dest, mode);
            },
          },
        }),
      (error) =>
        error instanceof CliError &&
        /Simulated disk write failure/.test(error.message)
    );

    const cleanTargetEntries = await fs.readdir(cleanTarget);
    assert.deepEqual(cleanTargetEntries, []);

    const targetWithUntracked = path.join(rootTemp, "with-untracked");
    await fs.mkdir(targetWithUntracked);

    let untrackedCount = 0;
    await assert.rejects(
      () =>
        generateBackendProject({
          projectName: "with-untracked",
          cwd: rootTemp,
          _testHooks: {
            async copyFileImpl(src, dest, mode) {
              untrackedCount += 1;
              if (untrackedCount === 7) {
                await fs.writeFile(
                  path.join(targetWithUntracked, "src", "external.txt"),
                  "external-process-data",
                  "utf8"
                );
                throw new Error("Simulated write failure after external file");
              }
              return fs.copyFile(src, dest, mode);
            },
          },
        }),
      (error) => error instanceof CliError && /Rollback notes:/.test(error.message)
    );

    const preservedExternal = await fs.readFile(
      path.join(targetWithUntracked, "src", "external.txt"),
      "utf8"
    );
    assert.equal(preservedExternal, "external-process-data");

    const srcEntries = await fs.readdir(path.join(targetWithUntracked, "src"));
    assert.deepEqual(srcEntries, ["external.txt"]);

    const rootEntries = await fs.readdir(rootTemp);
    assert.deepEqual(rootEntries.sort(), ["clean-empty", "with-untracked"]);
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("promptBackendOptions handles defaults, invalid-name re-prompts, buffered chunks, and early closure", async () => {
  const rootTemp = await createTestRunDir("rdk-prompts-");
  try {
    const out1 = createMemoryOutput();
    const in1 = createMockInputStream(["", "", "", "", "", ""]);
    const res1 = await promptBackendOptions({
      cwd: rootTemp,
      stdin: in1,
      stdout: out1.stream,
    });
    assert.deepEqual(
      {
        confirmed: res1.confirmed,
        projectName: res1.projectName,
        architecture: res1.architecture,
        language: res1.language,
        orm: res1.orm,
        prismaVersion: res1.prismaVersion,
        database: res1.database,
      },
      {
        confirmed: true,
        projectName: "my-api",
        architecture: "mvc",
        language: "javascript",
        orm: "mongoose",
        prismaVersion: null,
        database: "mongodb",
      }
    );

    const out2 = createMemoryOutput();
    const in2 = createMockInputStream(["Invalid Name", "good-api", "1", "1", "1", "1", "n"]);
    const res2 = await promptBackendOptions({
      cwd: rootTemp,
      stdin: in2,
      stdout: out2.stream,
    });
    assert.equal(res2.confirmed, false);
    assert.equal(res2.projectName, "good-api");
    assert.match(out2.read(), /cannot contain spaces/);

    const outSync = createMemoryOutput();
    const inSync = new PassThrough();
    inSync.isTTY = false;
    inSync.write("buffered-api\n1\n1\n1\n1\ny\n");
    inSync.end();
    const resSync = await promptBackendOptions({
      cwd: rootTemp,
      stdin: inSync,
      stdout: outSync.stream,
    });
    assert.equal(resSync.confirmed, true);
    assert.equal(resSync.projectName, "buffered-api");

    const out3 = createMemoryOutput();
    const in3 = createMockInputStream([]);
    await assert.rejects(
      () =>
        promptBackendOptions({
          cwd: rootTemp,
          stdin: in3,
          stdout: out3.stream,
        }),
      (error) => error instanceof CliError && /cancelled/.test(error.message)
    );

    const outPartial = createMemoryOutput();
    const inPartial = createMockInputStream(["partial-api"]);
    await assert.rejects(
      () =>
        promptBackendOptions({
          cwd: rootTemp,
          stdin: inPartial,
          stdout: outPartial.stream,
        }),
      (error) => error instanceof CliError && /cancelled/.test(error.message)
    );

    const outAlreadyEnded = createMemoryOutput();
    const inAlreadyEnded = new PassThrough();
    inAlreadyEnded.end();
    await assert.rejects(
      () =>
        promptBackendOptions({
          cwd: rootTemp,
          stdin: inAlreadyEnded,
          stdout: outAlreadyEnded.stream,
        }),
      (error) => error instanceof CliError && /cancelled/.test(error.message)
    );
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("installDependencies reports success/failure and handleCreateCommand preserves files on install failure", async () => {
  const okResult = await installDependencies("/unused", {
    runner: async () => {},
  });
  assert.deepEqual(okResult, { ok: true });

  const failResult = await installDependencies("/unused", {
    runner: async () => {
      throw new Error("network unavailable");
    },
  });
  assert.equal(failResult.ok, false);
  assert.match(failResult.error, /network unavailable/);

  const rootTemp = await createTestRunDir("rdk-install-fail-");
  try {
    const out = createMemoryOutput();
    const err = createMemoryOutput();
    const logger = createLogger({ stdout: out.stream, stderr: err.stream });

    const exitCode = await handleCreateCommand(["backend", "fail-install-api"], {
      flags: { yes: true, skipInstall: false },
      cwd: rootTemp,
      logger,
      installRunner: async () => {
        throw new Error("mock npm failure");
      },
    });

    assert.equal(exitCode, 1);
    assert.match(err.read(), /Project files were preserved/);
    assert.match(err.read(), /mock npm failure/);
    assert.match(err.read(), /Run "npm install" inside/);
    assert.doesNotMatch(err.read(), /&&/);

    const pkgStat = await fs.stat(
      path.join(rootTemp, "fail-install-api", "package.json")
    );
    assert.equal(pkgStat.isFile(), true);
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("copy-template preserves primary error if staging cleanup fails and surfaces standalone cleanup failures", async () => {
  const rootTemp = await createTestRunDir("rdk-cleanup-mask-");
  try {
    const primaryTarget = path.join(rootTemp, "primary-empty");
    await fs.mkdir(primaryTarget);

    let copyCount = 0;
    await assert.rejects(
      () =>
        generateBackendProject({
          projectName: "primary-empty",
          cwd: rootTemp,
          _testHooks: {
            async copyFileImpl(src, dest, mode) {
              copyCount += 1;
              if (copyCount === 4) {
                throw new Error("Primary write failure");
              }
              return fs.copyFile(src, dest, mode);
            },
            async rmImpl() {
              throw new Error("Simulated staging rm failure");
            },
          },
        }),
      (error) => {
        assert.ok(error instanceof CliError);
        assert.match(error.message, /Primary write failure/);
        assert.match(
          error.message,
          /Staging cleanup warning: Simulated staging rm failure/
        );
        return true;
      }
    );

    await assert.rejects(
      () =>
        generateBackendProject({
          projectName: "cleanup-only-fail",
          cwd: rootTemp,
          _testHooks: {
            async rmImpl() {
              throw new Error("Locked staging dir");
            },
          },
        }),
      (error) => {
        assert.ok(error instanceof CliError);
        assert.match(error.message, /temporary staging cleanup failed/);
        assert.match(error.message, /Locked staging dir/);
        return true;
      }
    );
  } finally {
    // Clean up any leftover .rdk-stage-* directory from mocked rmImpl tests.
    await cleanupTestRunDir(rootTemp);
  }
});

test("generated index.js inline middleware, PORT validation, fail-fast startup, controllers, and shutdown behave safely", async () => {
  const rootTemp = await createTestRunDir("rdk-gen-runtime-");
  try {
    const generated = await generateBackendProject({
      projectName: "runtime-api",
      cwd: rootTemp,
    });
    const projectDir = generated.targetDir;
    const nodeModulesDir = path.join(projectDir, "node_modules");

    await fs.mkdir(path.join(nodeModulesDir, "dotenv"), { recursive: true });
    await fs.writeFile(
      path.join(nodeModulesDir, "dotenv", "package.json"),
      JSON.stringify({
        name: "dotenv",
        version: "18.0.10",
        type: "module",
        main: "index.js",
      }),
      "utf8"
    );
    await fs.writeFile(
      path.join(nodeModulesDir, "dotenv", "index.js"),
      "export default { config() { return { parsed: {} }; } };\n",
      "utf8"
    );

    await fs.mkdir(path.join(nodeModulesDir, "mongoose"), { recursive: true });
    await fs.writeFile(
      path.join(nodeModulesDir, "mongoose", "package.json"),
      JSON.stringify({
        name: "mongoose",
        version: "9.13.6",
        type: "module",
        main: "index.js",
      }),
      "utf8"
    );
    await fs.writeFile(
      path.join(nodeModulesDir, "mongoose", "index.js"),
      [
        "const state = (globalThis.__rdkStubState ??= {",
        "  readyState: 0,",
        "  createCalls: 0,",
        "  users: [],",
        "  connectError: null,",
        "  disconnectError: null,",
        "});",
        "function makeValidationError(field, message) {",
        "  return Object.assign(new Error('Validation failed'), {",
        "    name: 'ValidationError',",
        "    errors: { [field]: { message } },",
        "  });",
        "}",
        "function validateDoc(doc, partial = false) {",
        "  const normalized = {};",
        "  if (!partial || Object.hasOwn(doc, 'name')) {",
        "    const name = String(doc.name ?? '').trim();",
        "    if (name.length < 2) throw makeValidationError('name', 'Name must be at least 2 characters.');",
        "    if (name.length > 100) throw makeValidationError('name', 'Name must be at most 100 characters.');",
        "    normalized.name = name;",
        "  }",
        "  if (!partial || Object.hasOwn(doc, 'email')) {",
        "    const email = String(doc.email ?? '').trim().toLowerCase();",
        "    if (!/^\\S+@\\S+\\.\\S+$/.test(email)) throw makeValidationError('email', 'Please provide a valid email address.');",
        "    normalized.email = email;",
        "  }",
        "  return normalized;",
        "}",
        "export default {",
        "  connection: {",
        "    get readyState() {",
        "      return state.readyState;",
        "    },",
        "  },",
        "  isValidObjectId(id) {",
        "    return typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);",
        "  },",
        "  async connect() {",
        "    if (state.connectError) {",
        "      throw state.connectError;",
        "    }",
        "    state.readyState = 1;",
        "  },",
        "  async disconnect() {",
        "    if (state.disconnectError) {",
        "      throw state.disconnectError;",
        "    }",
        "    state.readyState = 0;",
        "  },",
        "  Schema: class Schema {},",
        "  model() {",
        "    return {",
        "      find() {",
        "        return { sort() { return { async lean() { return [...state.users].reverse(); } }; } };",
        "      },",
        "      findById(id) {",
        "        return { async lean() { return state.users.find((u) => u._id === id) ?? null; } };",
        "      },",
        "      async create(doc) {",
        "        const normalized = validateDoc(doc, false);",
        "        if (state.users.some((u) => u.email === normalized.email)) {",
        "          throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });",
        "        }",
        "        state.createCalls += 1;",
        "        const created = { _id: String(state.createCalls).padStart(24, '0'), ...normalized };",
        "        state.users.push(created);",
        "        return created;",
        "      },",
        "      findByIdAndUpdate(id, updates, opts) {",
        "        return {",
        "          async lean() {",
        "            const idx = state.users.findIndex((u) => u._id === id);",
        "            const normalized = opts?.runValidators ? validateDoc(updates, true) : { ...updates };",
        "            if (normalized.email && state.users.some((u) => u._id !== id && u.email === normalized.email)) {",
        "              throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });",
        "            }",
        "            if (idx === -1) return null;",
        "            state.users[idx] = { ...state.users[idx], ...normalized };",
        "            return state.users[idx];",
        "          },",
        "        };",
        "      },",
        "      findByIdAndDelete(id) {",
        "        return {",
        "          async lean() {",
        "            const idx = state.users.findIndex((u) => u._id === id);",
        "            if (idx === -1) return null;",
        "            const [removed] = state.users.splice(idx, 1);",
        "            return removed;",
        "          },",
        "        };",
        "      },",
        "    };",
        "  },",
        "};",
        "",
      ].join("\n"),
      "utf8"
    );

    await fs.mkdir(path.join(nodeModulesDir, "express"), { recursive: true });
    await fs.writeFile(
      path.join(nodeModulesDir, "express", "package.json"),
      JSON.stringify({
        name: "express",
        version: "5.3.0",
        type: "module",
        main: "index.js",
      }),
      "utf8"
    );
    await fs.writeFile(
      path.join(nodeModulesDir, "express", "index.js"),
      [
        "const middlewares = (globalThis.__rdkStubMiddlewares ??= []);",
        "const routers = (globalThis.__rdkStubRouters ??= []);",
        "export function Router() {",
        "  const routerRoutes = [];",
        "  const router = {",
        "    routes: routerRoutes,",
        "    get(p, h) { routerRoutes.push({ method: 'GET', path: p, handler: h }); },",
        "    post(p, h) { routerRoutes.push({ method: 'POST', path: p, handler: h }); },",
        "    patch(p, h) { routerRoutes.push({ method: 'PATCH', path: p, handler: h }); },",
        "    delete(p, h) { routerRoutes.push({ method: 'DELETE', path: p, handler: h }); },",
        "    use(p, sub) { routerRoutes.push({ method: 'USE', path: p, sub }); },",
        "  };",
        "  routers.push(router);",
        "  return router;",
        "}",
        "export default function express() {",
        "  return {",
        "    use(...args) {",
        '      if (typeof args[0] === "function") {',
        "        middlewares.push(args[0]);",
        "      }",
        "    },",
        "    listen(_port, onListening) {",
        "      const server = {",
        "        once() {},",
        "        removeListener() {},",
        "        close(cb) { cb?.(null); },",
        "      };",
        "      queueMicrotask(() => onListening?.());",
        "      return server;",
        "    },",
        "  };",
        "}",
        "express.json = () => function jsonParser(_req, _res, next) { next?.(); };",
        "express.urlencoded = () => function urlencodedParser(_req, _res, next) { next?.(); };",
        "",
      ].join("\n"),
      "utf8"
    );

    const indexUrl = JSON.stringify(
      pathToFileURL(path.join(projectDir, "src/index.js")).href
    );

    const inlineRunner = path.join(rootTemp, "verify-inline-handlers.mjs");
    await fs.writeFile(
      inlineRunner,
      [
        'import assert from "node:assert/strict";',
        `import { AppError } from ${JSON.stringify(pathToFileURL(path.join(projectDir, "src/utils/AppError.js")).href)};`,
        `import { connectDB, disconnectDB } from ${JSON.stringify(pathToFileURL(path.join(projectDir, "src/config/database.js")).href)};`,
        `import { getHealth, getLiveness } from ${JSON.stringify(pathToFileURL(path.join(projectDir, "src/controllers/health.controller.js")).href)};`,
        `import { createUser } from ${JSON.stringify(pathToFileURL(path.join(projectDir, "src/services/user.service.js")).href)};`,
        `import { createUser as createUserCtrl } from ${JSON.stringify(pathToFileURL(path.join(projectDir, "src/controllers/user.controller.js")).href)};`,
        "",
        'process.env.MONGODB_URI = "mongodb://localhost:27017/rdk";',
        `await import(${indexUrl});`,
        "",
        "const middlewares = globalThis.__rdkStubMiddlewares;",
        "assert.equal(middlewares.length, 5);",
        'assert.equal(middlewares[0].name, "jsonParser");',
        'assert.equal(middlewares[1].name, "urlencodedParser");',
        'assert.equal(middlewares[2].name, "requestLogger");',
        "assert.equal(middlewares[3].length, 3);",
        "assert.equal(middlewares[4].length, 4);",
        "",
        "const requestLogger = middlewares[2];",
        "const notFoundHandler = middlewares[3];",
        "const errorHandler = middlewares[4];",
        "",
        "const loggerCalls = [];",
        "const origConsoleLog = console.log;",
        "let loggerNextCalled = false;",
        "console.log = (...args) => loggerCalls.push(args);",
        "try {",
        "  requestLogger(",
        '    { originalUrl: "/api/users", method: "POST", body: { name: "Alice" } },',
        "    {},",
        "    () => { loggerNextCalled = true; }",
        "  );",
        "} finally {",
        "  console.log = origConsoleLog;",
        "}",
        "assert.equal(loggerNextCalled, true);",
        "assert.deepEqual(loggerCalls, [",
        '  ["URL:", "/api/users"],',
        '  ["Method:", "POST"],',
        '  ["Body:", { name: "Alice" }],',
        "]);",
        "",
        "const origConsoleError = console.error;",
        "const loggedErrors = [];",
        "console.error = (...args) => loggedErrors.push(args.join(\" \"));",
        "",
        "function invokeErrorHandler(err, nodeEnvValue) {",
        "  if (nodeEnvValue === undefined) {",
        "    delete process.env.NODE_ENV;",
        "  } else {",
        "    process.env.NODE_ENV = nodeEnvValue;",
        "  }",
        "  const res = {",
        "    headersSent: false,",
        "    statusCode: 200,",
        "    body: null,",
        "    status(code) { this.statusCode = code; return this; },",
        "    json(payload) { this.body = payload; return this; },",
        "  };",
        "  errorHandler(err, {}, res, () => {});",
        "  return res;",
        "}",
        "",
        "try {",
        '  for (const envMode of ["development", undefined, "staging", "production ", "production"]) {',
        "    let notFoundErr;",
        '    notFoundHandler({ method: "GET", originalUrl: "/api/does-not-exist" }, {}, (err) => { notFoundErr = err; });',
        "    const res404 = invokeErrorHandler(notFoundErr, envMode);",
        "    assert.equal(res404.statusCode, 404);",
        '    assert.equal(res404.body.status, "error");',
        '    assert.equal("stack" in res404.body, false);',
        '    assert.doesNotMatch(JSON.stringify(res404.body), /index\\.js/);',
        '    assert.equal(res404.body.message, "Route not found.");',
        "",
        '    const parseErr = Object.assign(new SyntaxError("Unexpected token"), { type: "entity.parse.failed" });',
        "    const resJson = invokeErrorHandler(parseErr, envMode);",
        "    assert.equal(resJson.statusCode, 400);",
        '    assert.equal(resJson.body.status, "error");',
        '    assert.equal("stack" in resJson.body, false);',
        '    assert.equal(resJson.body.message, "Invalid JSON request body.");',
        "",
        '    const res500 = invokeErrorHandler(new Error("Internal detail"), envMode);',
        "    assert.equal(res500.statusCode, 500);",
        '    assert.equal(res500.body.status, "error");',
        '    assert.equal("stack" in res500.body, false);',
        '    if (envMode?.trim() === "production") {',
        '      assert.equal(res500.body.message, "Internal server error.");',
        "    } else {",
        '      assert.equal(res500.body.message, "Internal detail");',
        "    }",
        "  }",
        "",
        '  const resApp = invokeErrorHandler(new AppError("Bad request", 400), "development");',
        "  assert.equal(resApp.statusCode, 400);",
        '  assert.equal(resApp.body.status, "error");',
        '  assert.equal("stack" in resApp.body, false);',
        "",
        "  let delegated = null;",
        "  let statusCalled = false;",
        "  errorHandler(",
        '    new Error("Already streaming"),',
        "    {},",
        "    { headersSent: true, status() { statusCalled = true; return this; } },",
        "    (err) => { delegated = err; }",
        "  );",
        "  assert.equal(statusCalled, false);",
        '  assert.equal(delegated?.message, "Already streaming");',
        "  assert.ok(loggedErrors.length > 0);",
        "} finally {",
        "  console.error = origConsoleError;",
        "}",
        "",
        "function createMockRes() {",
        "  return {",
        "    statusCode: 200,",
        "    body: null,",
        "    status(code) { this.statusCode = code; return this; },",
        "    json(payload) { this.body = payload; return this; },",
        "  };",
        "}",
        "",
        "await disconnectDB();",
        "const liveRes = createMockRes();",
        "getLiveness({}, liveRes);",
        "assert.equal(liveRes.statusCode, 200);",
        'assert.equal(liveRes.body.status, "ok");',
        "",
        "const degradedRes = createMockRes();",
        "getHealth({}, degradedRes);",
        "assert.equal(degradedRes.statusCode, 503);",
        "assert.equal(degradedRes.body.database.connected, false);",
        "",
        'await connectDB("mongodb://localhost:27017/rdk");',
        "const healthyRes = createMockRes();",
        "getHealth({}, healthyRes);",
        "assert.equal(healthyRes.statusCode, 200);",
        "assert.equal(healthyRes.body.database.connected, true);",
        "await disconnectDB();",
        "",
        'await assert.rejects(() => createUser({ name: 123, email: "a@b.com" }), /non-empty strings/);',
        'await assert.rejects(() => createUser({ name: true, email: "a@b.com" }), /non-empty strings/);',
        'await assert.rejects(() => createUser({ name: "   ", email: "a@b.com" }), /non-empty strings/);',
        "assert.equal(globalThis.__rdkStubState.createCalls, 0);",
        "",
        'for (const badBody of [null, [], "text"]) {',
        "  const forwarded = await new Promise((resolve) => {",
        "    createUserCtrl({ body: badBody }, {}, resolve);",
        "  });",
        "  assert.equal(forwarded?.statusCode, 400);",
        "  assert.match(forwarded?.message, /Request body must be a JSON object/);",
        "}",
        "",
        "const userRouter = globalThis.__rdkStubRouters.find((r) =>",
        '  r.routes.some((route) => route.path === "/:id")',
        ");",
        "assert.ok(userRouter);",
        'const findRoute = (method, routePath) => userRouter.routes.find((r) => r.method === method && r.path === routePath)?.handler;',
        'const getUsersHandler = findRoute("GET", "/");',
        'const getUserHandler = findRoute("GET", "/:id");',
        'const createUserHandler = findRoute("POST", "/");',
        'const updateUserHandler = findRoute("PATCH", "/:id");',
        'const deleteUserHandler = findRoute("DELETE", "/:id");',
        "for (const h of [getUsersHandler, getUserHandler, createUserHandler, updateUserHandler, deleteUserHandler]) {",
        '  assert.equal(typeof h, "function");',
        "}",
        "",
        "async function runRoute(handler, req) {",
        "  const res = createMockRes();",
        "  let caught = null;",
        "  await new Promise((resolve) => {",
        "    const origJson = res.json.bind(res);",
        "    res.json = (payload) => { origJson(payload); resolve(); return res; };",
        "    handler(req, res, (err) => { caught = err; resolve(); });",
        "  });",
        "  if (caught) {",
        "    return invokeErrorHandler(caught, \"production\");",
        "  }",
        "  return res;",
        "}",
        "",
        "const createdAda = await runRoute(createUserHandler, {",
        '  body: { name: "Ada Lovelace", email: "Ada@Example.com" },',
        "});",
        "assert.equal(createdAda.statusCode, 201);",
        'assert.equal(createdAda.body.status, "ok");',
        'assert.equal(createdAda.body.data.email, "ada@example.com");',
        "const adaId = createdAda.body.data._id;",
        "",
        "const createdGrace = await runRoute(createUserHandler, {",
        '  body: { name: "Grace Hopper", email: "grace@example.com" },',
        "});",
        "assert.equal(createdGrace.statusCode, 201);",
        "const graceId = createdGrace.body.data._id;",
        "",
        "const listRes = await runRoute(getUsersHandler, {});",
        "assert.equal(listRes.statusCode, 200);",
        "assert.equal(listRes.body.data.length, 2);",
        "",
        "const getRes = await runRoute(getUserHandler, { params: { id: adaId } });",
        "assert.equal(getRes.statusCode, 200);",
        'assert.equal(getRes.body.data.name, "Ada Lovelace");',
        "",
        "const patchRes = await runRoute(updateUserHandler, {",
        "  params: { id: adaId },",
        '  body: { name: "Ada King" },',
        "});",
        "assert.equal(patchRes.statusCode, 200);",
        'assert.equal(patchRes.body.data.name, "Ada King");',
        "",
        'const badIdGet = await runRoute(getUserHandler, { params: { id: "not-an-id" } });',
        "assert.equal(badIdGet.statusCode, 400);",
        'assert.equal(badIdGet.body.status, "error");',
        'assert.equal(badIdGet.body.message, "Invalid user id.");',
        'const badIdPatch = await runRoute(updateUserHandler, { params: { id: "bad" }, body: { name: "New" } });',
        "assert.equal(badIdPatch.statusCode, 400);",
        'assert.equal(badIdPatch.body.status, "error");',
        'const badIdDel = await runRoute(deleteUserHandler, { params: { id: "bad" } });',
        "assert.equal(badIdDel.statusCode, 400);",
        'assert.equal(badIdDel.body.status, "error");',
        "",
        'const missingId = "507f1f77bcf86cd799439011";',
        "const missingGet = await runRoute(getUserHandler, { params: { id: missingId } });",
        "assert.equal(missingGet.statusCode, 404);",
        'assert.equal(missingGet.body.status, "error");',
        'assert.equal(missingGet.body.message, "User not found.");',
        "const missingPatch = await runRoute(updateUserHandler, { params: { id: missingId }, body: { name: \"Ghost\" } });",
        "assert.equal(missingPatch.statusCode, 404);",
        'assert.equal(missingPatch.body.status, "error");',
        "const missingDel = await runRoute(deleteUserHandler, { params: { id: missingId } });",
        "assert.equal(missingDel.statusCode, 404);",
        'assert.equal(missingDel.body.status, "error");',
        "",
        "const dupCreate = await runRoute(createUserHandler, {",
        '  body: { name: "Dup", email: "ada@example.com" },',
        "});",
        "assert.equal(dupCreate.statusCode, 409);",
        'assert.equal(dupCreate.body.status, "error");',
        "const dupPatch = await runRoute(updateUserHandler, {",
        "  params: { id: graceId },",
        '  body: { email: "ada@example.com" },',
        "});",
        "assert.equal(dupPatch.statusCode, 409);",
        'assert.equal(dupPatch.body.status, "error");',
        "",
        "for (const badBody of [null, [], \"text\"]) {",
        "  const badPatch = await runRoute(updateUserHandler, { params: { id: adaId }, body: badBody });",
        "  assert.equal(badPatch.statusCode, 400);",
        '  assert.equal(badPatch.body.status, "error");',
        "  assert.equal(badPatch.body.message, \"Request body must be a JSON object.\");",
        "}",
        "const emptyPatch = await runRoute(updateUserHandler, { params: { id: adaId }, body: {} });",
        "assert.equal(emptyPatch.statusCode, 400);",
        'assert.equal(emptyPatch.body.status, "error");',
        'assert.match(emptyPatch.body.message, /Provide at least one field/);',
        "const unknownOnlyPatch = await runRoute(updateUserHandler, { params: { id: adaId }, body: { role: \"admin\" } });",
        "assert.equal(unknownOnlyPatch.statusCode, 400);",
        'assert.equal(unknownOnlyPatch.body.status, "error");',
        "",
        "const shortNameCreate = await runRoute(createUserHandler, { body: { name: \"A\", email: \"a@b.com\" } });",
        "assert.equal(shortNameCreate.statusCode, 400);",
        'assert.equal(shortNameCreate.body.status, "error");',
        "const badEmailPatch = await runRoute(updateUserHandler, { params: { id: adaId }, body: { email: \"bad-email\" } });",
        "assert.equal(badEmailPatch.statusCode, 400);",
        'assert.equal(badEmailPatch.body.status, "error");',
        "const blankNamePatch = await runRoute(updateUserHandler, { params: { id: adaId }, body: { name: \"   \" } });",
        "assert.equal(blankNamePatch.statusCode, 400);",
        'assert.equal(blankNamePatch.body.status, "error");',
        "",
        "const delRes = await runRoute(deleteUserHandler, { params: { id: adaId } });",
        "assert.equal(delRes.statusCode, 200);",
        'assert.equal(delRes.body.status, "ok");',
        "assert.deepEqual(delRes.body.data, { id: adaId, deleted: true });",
        "const afterDelGet = await runRoute(getUserHandler, { params: { id: adaId } });",
        "assert.equal(afterDelGet.statusCode, 404);",
        'assert.equal(afterDelGet.body.status, "error");',
        "",
      ].join("\n"),
      "utf8"
    );

    await execFileAsync(process.execPath, [inlineRunner], { cwd: projectDir });

    const indexPath = path.join(projectDir, "src/index.js");

    for (const badPort of ["5e2", "0x1388", "0", "70000", "abc"]) {
      let portRes;
      try {
        await execFileAsync(process.execPath, [indexPath], {
          cwd: projectDir,
          env: {
            ...process.env,
            MONGODB_URI: "mongodb://localhost:27017/rdk",
            PORT: badPort,
          },
        });
        portRes = { exitCode: 0, stdout: "", stderr: "" };
      } catch (error) {
        portRes = {
          exitCode: typeof error.code === "number" ? error.code : 1,
          stdout: error.stdout ?? "",
          stderr: error.stderr ?? "",
        };
      }
      assert.equal(portRes.exitCode, 1);
      assert.match(portRes.stderr, /Invalid PORT value/);
      assert.doesNotMatch(portRes.stdout, /\[server\] Listening/);
    }

    const dbFailRunner = path.join(rootTemp, "verify-db-fail.mjs");
    await fs.writeFile(
      dbFailRunner,
      [
        'process.env.MONGODB_URI = "mongodb://localhost:27017/rdk";',
        "globalThis.__rdkStubState = {",
        "  readyState: 0,",
        "  createCalls: 0,",
        '  connectError: new Error("ECONNREFUSED"),',
        "  disconnectError: null,",
        "};",
        `await import(${indexUrl});`,
        "",
      ].join("\n"),
      "utf8"
    );
    let dbFailRes;
    try {
      await execFileAsync(process.execPath, [dbFailRunner], { cwd: projectDir });
      dbFailRes = { exitCode: 0, stdout: "", stderr: "" };
    } catch (error) {
      dbFailRes = {
        exitCode: typeof error.code === "number" ? error.code : 1,
        stdout: error.stdout ?? "",
        stderr: error.stderr ?? "",
      };
    }
    assert.equal(dbFailRes.exitCode, 1);
    assert.match(dbFailRes.stderr, /MongoDB connection failed: ECONNREFUSED/);
    assert.doesNotMatch(dbFailRes.stdout, /\[server\] Listening/);

    const shutdownRunner = path.join(rootTemp, "verify-shutdown.mjs");
    await fs.writeFile(
      shutdownRunner,
      [
        'process.env.MONGODB_URI = "mongodb://localhost:27017/rdk";',
        "globalThis.__rdkStubState = {",
        "  readyState: 0,",
        "  createCalls: 0,",
        "  connectError: null,",
        '  disconnectError: new Error("mock disconnect failure"),',
        "};",
        'process.on("unhandledRejection", (err) => {',
        '  console.error("UNHANDLED_REJECTION", err);',
        "  process.exit(99);",
        "});",
        "const origLog = console.log;",
        "console.log = (...args) => {",
        "  origLog(...args);",
        '  if (String(args[0]).includes("Health endpoint:")) {',
        '    queueMicrotask(() => process.emit("SIGINT"));',
        "  }",
        "};",
        `await import(${indexUrl});`,
        "",
      ].join("\n"),
      "utf8"
    );

    let shutdownResult;
    try {
      const { stdout, stderr } = await execFileAsync(
        process.execPath,
        [shutdownRunner],
        { cwd: projectDir }
      );
      shutdownResult = { exitCode: 0, stdout, stderr };
    } catch (error) {
      shutdownResult = {
        exitCode: typeof error.code === "number" ? error.code : 1,
        stdout: error.stdout ?? "",
        stderr: error.stderr ?? "",
      };
    }

    assert.equal(shutdownResult.exitCode, 1);
    assert.match(
      shutdownResult.stderr,
      /Database disconnect error: mock disconnect failure/
    );
    assert.doesNotMatch(shutdownResult.stderr, /UNHANDLED_REJECTION/);
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("generated cors: true backend registers cors before express.json() and respects CORS_ORIGIN fallback", async () => {
  const rootTemp = await createTestRunDir("rdk-gen-cors-runtime-");
  try {
    const generated = await generateBackendProject({
      projectName: "cors-runtime-api",
      cors: true,
      cwd: rootTemp,
    });
    const projectDir = generated.targetDir;
    const nodeModulesDir = path.join(projectDir, "node_modules");

    await fs.mkdir(path.join(nodeModulesDir, "dotenv"), { recursive: true });
    await fs.writeFile(
      path.join(nodeModulesDir, "dotenv", "package.json"),
      JSON.stringify({ name: "dotenv", version: "18.0.10", type: "module", main: "index.js" }),
      "utf8"
    );
    await fs.writeFile(
      path.join(nodeModulesDir, "dotenv", "index.js"),
      "export default { config() { return { parsed: {} }; } };\n",
      "utf8"
    );

    await fs.mkdir(path.join(nodeModulesDir, "cors"), { recursive: true });
    await fs.writeFile(
      path.join(nodeModulesDir, "cors", "package.json"),
      JSON.stringify({ name: "cors", version: "2.8.6", type: "module", main: "index.js" }),
      "utf8"
    );
    await fs.writeFile(
      path.join(nodeModulesDir, "cors", "index.js"),
      [
        "export default function cors(options = {}) {",
        "  (globalThis.__rdkCorsOptions ??= []).push(options);",
        "  return function corsMiddleware(_req, res, next) {",
        "    res?.setHeader?.('Access-Control-Allow-Origin', options.origin);",
        "    next?.();",
        "  };",
        "}",
        "",
      ].join("\n"),
      "utf8"
    );

    await fs.mkdir(path.join(nodeModulesDir, "mongoose"), { recursive: true });
    await fs.writeFile(
      path.join(nodeModulesDir, "mongoose", "package.json"),
      JSON.stringify({ name: "mongoose", version: "9.13.6", type: "module", main: "index.js" }),
      "utf8"
    );
    await fs.writeFile(
      path.join(nodeModulesDir, "mongoose", "index.js"),
      [
        "export default {",
        "  connection: { readyState: 1 },",
        "  async connect() {},",
        "  async disconnect() {},",
        "  Schema: class Schema { constructor() {} },",
        "  model() { return {}; },",
        "};",
        "",
      ].join("\n"),
      "utf8"
    );

    await fs.mkdir(path.join(nodeModulesDir, "express"), { recursive: true });
    await fs.writeFile(
      path.join(nodeModulesDir, "express", "package.json"),
      JSON.stringify({ name: "express", version: "5.3.0", type: "module", main: "index.js" }),
      "utf8"
    );
    await fs.writeFile(
      path.join(nodeModulesDir, "express", "index.js"),
      [
        "const middlewares = (globalThis.__rdkCorsMiddlewares ??= []);",
        "export function Router() {",
        "  return { get() {}, post() {}, patch() {}, delete() {}, use() {} };",
        "}",
        "export default function express() {",
        "  return {",
        "    use(...args) { if (typeof args[0] === 'function') middlewares.push(args[0]); },",
        "    listen(_port, onListening) {",
        "      queueMicrotask(() => onListening?.());",
        "      return { once() {}, removeListener() {}, close(cb) { cb?.(null); } };",
        "    },",
        "  };",
        "}",
        "express.json = () => function jsonParser(_req, _res, next) { next?.(); };",
        "express.urlencoded = () => function urlencodedParser(_req, _res, next) { next?.(); };",
        "",
      ].join("\n"),
      "utf8"
    );

    const runner = path.join(rootTemp, "verify-cors.mjs");
    await fs.writeFile(
      runner,
      [
        'import assert from "node:assert/strict";',
        'process.env.MONGODB_URI = "mongodb://localhost:27017/rdk";',
        'delete process.env.CORS_ORIGIN;',
        `await import(${JSON.stringify(pathToFileURL(path.join(projectDir, "src/index.js")).href)} + "?default=1");`,
        'assert.equal(globalThis.__rdkCorsMiddlewares[0].name, "corsMiddleware");',
        'assert.equal(globalThis.__rdkCorsMiddlewares[1].name, "jsonParser");',
        'assert.deepEqual(globalThis.__rdkCorsOptions[0], { origin: "http://localhost:5173" });',
        "const headers = {};",
        "globalThis.__rdkCorsMiddlewares[0]({}, { setHeader(k, v) { headers[k] = v; } }, () => {});",
        'assert.equal(headers["Access-Control-Allow-Origin"], "http://localhost:5173");',
        'process.env.CORS_ORIGIN = "  https://app.example.com  ";',
        `await import(${JSON.stringify(pathToFileURL(path.join(projectDir, "src/index.js")).href)} + "?custom=1");`,
        'assert.deepEqual(globalThis.__rdkCorsOptions[1], { origin: "https://app.example.com" });',
        "process.exit(0);",
        "",
      ].join("\n"),
      "utf8"
    );

    const { stderr } = await execFileAsync(process.execPath, [runner], {
      cwd: projectDir,
    });
    assert.equal(stderr, "");
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

const EXPECTED_MVC_TS_FILES = [
  ".env",
  ".env.example",
  ".gitignore",
  "package.json",
  "README.md",
  "src/config/database.ts",
  "src/controllers/health.controller.ts",
  "src/controllers/user.controller.ts",
  "src/index.ts",
  "src/middlewares/logger.ts",
  "src/models/user.model.ts",
  "src/routes/health.routes.ts",
  "src/routes/index.ts",
  "src/routes/user.routes.ts",
  "src/services/health.service.ts",
  "src/services/user.service.ts",
  "src/utils/AppError.ts",
  "src/utils/asyncHandler.ts",
  "tsconfig.json",
].sort();

test("generateBackendProject supports Express MVC + Mongoose + TypeScript (standalone and CORS)", async () => {
  const rootTemp = await createTestRunDir("rdk-mvc-ts-mongoose-");
  try {
    const offResult = await generateBackendProject({
      projectName: "mvc-ts-api",
      architecture: "mvc",
      language: "typescript",
      orm: "mongoose",
      cwd: rootTemp,
    });

    assert.equal(offResult.files.length, 19);
    assert.deepEqual([...offResult.files].sort(), EXPECTED_MVC_TS_FILES);

    const offPkg = JSON.parse(
      await fs.readFile(path.join(offResult.targetDir, "package.json"), "utf8")
    );
    assert.equal(offPkg.name, "mvc-ts-api");
    assert.equal(offPkg.main, "dist/index.js");
    assert.equal(offPkg.type, "module");
    assert.equal(offPkg.engines.node, ">=20.19.0");
    assert.deepEqual(offPkg.scripts, {
      build: "tsc",
      start: "node dist/index.js",
      dev: "tsx watch src/index.ts",
    });
    assert.deepEqual(offPkg.dependencies, {
      dotenv: compatibility.packages.dotenv.version,
      express: compatibility.packages.express.version,
      mongoose: compatibility.packages.mongoose.version,
    });
    assert.deepEqual(offPkg.devDependencies, {
      "@types/express": compatibility.packages.typesExpress.version,
      "@types/node": compatibility.packages.typesNode.version,
      tsx: compatibility.packages.tsx.version,
      typescript: compatibility.packages.typescript.version,
    });
    assert.equal(Object.hasOwn(offPkg.devDependencies, "@types/mongoose"), false);

    const tsconfig = JSON.parse(
      await fs.readFile(path.join(offResult.targetDir, "tsconfig.json"), "utf8")
    );
    assert.equal(tsconfig.compilerOptions.module, "NodeNext");
    assert.equal(tsconfig.compilerOptions.moduleResolution, "NodeNext");
    assert.equal(tsconfig.compilerOptions.strict, true);
    assert.equal(tsconfig.compilerOptions.outDir, "dist");

    const offIndex = await fs.readFile(
      path.join(offResult.targetDir, "src/index.ts"),
      "utf8"
    );
    assert.doesNotMatch(offIndex, /import cors from/);
    assert.doesNotMatch(offIndex, /app\.use\(cors/);
    assert.doesNotMatch(offIndex, /\{\{cors/);

    const offEnv = await fs.readFile(
      path.join(offResult.targetDir, ".env"),
      "utf8"
    );
    assert.match(offEnv, /^MONGODB_URI=mongodb:\/\/localhost:27017\/rdk$/m);
    assert.doesNotMatch(offEnv, /CORS_ORIGIN/);

    const gitignore = await fs.readFile(
      path.join(offResult.targetDir, ".gitignore"),
      "utf8"
    );
    assert.match(gitignore, /^dist\/$/m);
    assert.match(gitignore, /^\.env$/m);

    const readme = await fs.readFile(
      path.join(offResult.targetDir, "README.md"),
      "utf8"
    );
    assert.match(readme, /Express\.js \(MVC\) \+ MongoDB \(Mongoose, TypeScript\)/);
    assert.match(readme, /npm run build/);

    const corsResult = await generateBackendProject({
      projectName: "mvc-ts-cors-api",
      architecture: "mvc",
      language: "typescript",
      orm: "mongoose",
      cors: true,
      cwd: rootTemp,
    });
    const corsPkg = JSON.parse(
      await fs.readFile(path.join(corsResult.targetDir, "package.json"), "utf8")
    );
    assert.equal(corsPkg.dependencies.cors, compatibility.packages.cors.version);
    assert.equal(
      corsPkg.devDependencies["@types/cors"],
      compatibility.packages.typesCors.version
    );

    const corsIndex = await fs.readFile(
      path.join(corsResult.targetDir, "src/index.ts"),
      "utf8"
    );
    assert.match(corsIndex, /^import cors from "cors";/m);
    assert.match(
      corsIndex,
      /^\s{2}app\.use\(cors\(\{ origin: process\.env\.CORS_ORIGIN\?\.trim\(\) \|\| "http:\/\/localhost:5173" \}\)\);/m
    );
    assert.ok(corsIndex.indexOf("app.use(cors(") < corsIndex.indexOf("app.use(express.json())"));
    const corsEnv = await fs.readFile(
      path.join(corsResult.targetDir, ".env"),
      "utf8"
    );
    assert.match(corsEnv, /^CORS_ORIGIN=http:\/\/localhost:5173$/m);
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

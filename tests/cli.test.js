import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import zlib from "node:zlib";
import { runCli } from "../src/commands/index.js";

const execFileAsync = promisify(execFile);
const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const BIN_PATH = fileURLToPath(new URL("../bin/rdk.js", import.meta.url));
const PKG_PATH = fileURLToPath(new URL("../package.json", import.meta.url));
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

/**
 * Execute the CLI entrypoint as a real subprocess without shell interpolation.
 *
 * @param {string[]} args
 * @param {string} [cwd]
 * @returns {Promise<{ exitCode: number, stdout: string, stderr: string }>}
 */
async function runCliProcess(args, cwd = process.cwd()) {
  try {
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      [BIN_PATH, ...args],
      { cwd }
    );
    return { exitCode: 0, stdout, stderr };
  } catch (error) {
    return {
      exitCode: typeof error.code === "number" ? error.code : 1,
      stdout: error.stdout ?? "",
      stderr: error.stderr ?? "",
    };
  }
}

test("displays root help and create help with exit code 0", async () => {
  for (const args of [[], ["--help"], ["-h"], ["help"]]) {
    const res = await runCliProcess(args);
    assert.equal(res.exitCode, 0);
    assert.equal(res.stderr, "");
    assert.match(res.stdout, /RDK - React & Express Project Generator CLI/);
    assert.match(res.stdout, /create <type> \[project-name\]/);
    assert.match(
      res.stdout,
      /React \+ Vite MVC & Modular application \(JavaScript and TypeScript, optional Tailwind CSS, Redux Toolkit, React Router, and Axios\)/
    );
    assert.match(
      res.stdout,
      /Express MVC & Modular API server \(Mongoose\/MongoDB, Prisma 7\/8 PostgreSQL\)/
    );
  }

  for (const args of [
    ["create", "--help"],
    ["create", "-h"],
    ["help", "create"],
    ["create", "frontend", "--help"],
    ["create", "backend", "--help"],
  ]) {
    const res = await runCliProcess(args);
    assert.equal(res.exitCode, 0);
    assert.equal(res.stderr, "");
    assert.match(res.stdout, /rdk create <type> \[project-name\]/);
    assert.match(res.stdout, /--yes/);
    assert.match(res.stdout, /--skip-install/);
    assert.match(res.stdout, /--architecture/);
    assert.match(res.stdout, /--language/);
    assert.doesNotMatch(res.stdout, /Prisma only/i);
    assert.match(res.stdout, /--styling/);
    assert.match(res.stdout, /--state/);
    assert.match(res.stdout, /--orm/);
    assert.match(res.stdout, /--prisma-version/);
    assert.match(res.stdout, /--database/);
    assert.match(res.stdout, /--router/);
    assert.match(res.stdout, /--axios/);
  }
});

test("displays package version with --version and -v", async () => {
  const pkg = JSON.parse(await fs.readFile(PKG_PATH, "utf8"));

  for (const flag of ["--version", "-v"]) {
    const res = await runCliProcess([flag]);
    assert.equal(res.exitCode, 0);
    assert.equal(res.stderr, "");
    assert.equal(res.stdout.trim(), `${pkg.name} v${pkg.version}`);
  }
});

test("generates frontend React MVC JS project (core and optional Router/Axios) and backend MVC project with --yes --skip-install", async () => {
  const tempDir = await createTestRunDir("rdk cli spaces ");
  try {
    const nonTtyFrontend = await runCliProcess(["create", "frontend"], tempDir);
    assert.equal(nonTtyFrontend.exitCode, 1);
    assert.equal(nonTtyFrontend.stdout, "");
    assert.match(nonTtyFrontend.stderr, /Interactive prompts require a terminal/);
    assert.match(nonTtyFrontend.stderr, /--yes/);

    const entriesBefore = await fs.readdir(tempDir);
    assert.deepEqual(entriesBefore, []);

    const frontendCoreRes = await runCliProcess(
      ["create", "frontend", "my-ui", "--yes", "--skip-install"],
      tempDir
    );
    assert.equal(frontendCoreRes.exitCode, 0, frontendCoreRes.stderr);
    assert.equal(frontendCoreRes.stderr, "");
    assert.match(frontendCoreRes.stdout, /Created 9 files/);
    assert.match(frontendCoreRes.stdout, /Skipped dependency installation/);
    assert.doesNotMatch(frontendCoreRes.stdout, /Review \.env/);

    const frontendPkg = JSON.parse(
      await fs.readFile(path.join(tempDir, "my-ui/package.json"), "utf8")
    );
    assert.equal(frontendPkg.name, "my-ui");
    assert.equal(Object.hasOwn(frontendPkg.dependencies, "@reduxjs/toolkit"), false);
    assert.equal(Object.hasOwn(frontendPkg.dependencies, "react-redux"), false);

    const stateNoneRes = await runCliProcess(
      [
        "create",
        "frontend",
        "my-ui-none",
        "--state",
        "NONE",
        "--yes",
        "--skip-install",
      ],
      tempDir
    );
    assert.equal(stateNoneRes.exitCode, 0, stateNoneRes.stderr);
    assert.match(stateNoneRes.stdout, /Created 9 files/);
    const stateNonePkg = JSON.parse(
      await fs.readFile(path.join(tempDir, "my-ui-none/package.json"), "utf8")
    );
    assert.deepEqual(Object.keys(stateNonePkg.dependencies), [
      "react",
      "react-dom",
    ]);
    await assert.rejects(() => fs.stat(path.join(tempDir, "my-ui/.env")), {
      code: "ENOENT",
    });

    const frontendFullRes = await runCliProcess(
      [
        "create",
        "frontend",
        "my-ui-full",
        "--router",
        "--axios",
        "--yes",
        "--skip-install",
      ],
      tempDir
    );
    assert.equal(frontendFullRes.exitCode, 0, frontendFullRes.stderr);
    assert.equal(frontendFullRes.stderr, "");
    assert.match(frontendFullRes.stdout, /Created 16 files/);
    assert.match(frontendFullRes.stdout, /Review \.env/);

    const backendRes = await runCliProcess(
      ["create", "backend", "my-api", "--yes", "--skip-install"],
      tempDir
    );
    assert.equal(backendRes.exitCode, 0);
    assert.equal(backendRes.stderr, "");
    assert.match(backendRes.stdout, /Created 18 files/);
    assert.match(backendRes.stdout, /Skipped dependency installation/);
    assert.match(backendRes.stdout, /Review or edit \.env/);
    assert.doesNotMatch(backendRes.stdout, /cp \.env\.example \.env/);

    const entriesAfterBackend = (await fs.readdir(tempDir)).sort();
    assert.deepEqual(entriesAfterBackend, [
      "my-api",
      "my-ui",
      "my-ui-full",
      "my-ui-none",
    ]);

    const projectDir = path.join(tempDir, "my-api");
    const generatedPkg = JSON.parse(
      await fs.readFile(path.join(projectDir, "package.json"), "utf8")
    );
    assert.equal(generatedPkg.name, "my-api");
    assert.equal(generatedPkg.main, "src/index.js");
    assert.equal(generatedPkg.engines.node, ">=20.19.0");
    assert.equal(generatedPkg.scripts.start, "node src/index.js");
    assert.equal(generatedPkg.scripts.dev, "node --watch src/index.js");

    const envContent = await fs.readFile(path.join(projectDir, ".env"), "utf8");
    assert.match(envContent, /^PORT=5000$/m);
    assert.match(envContent, /^NODE_ENV=development$/m);
    assert.match(envContent, /^MONGODB_URI=mongodb:\/\/localhost:27017\/rdk$/m);

    const indexStat = await fs.stat(path.join(projectDir, "src/index.js"));
    assert.equal(indexStat.isFile(), true);
    const loggerStat = await fs.stat(
      path.join(projectDir, "src/middlewares/logger.js")
    );
    assert.equal(loggerStat.isFile(), true);

    for (const removedFile of [
      "src/server.js",
      "src/config/config.js",
      "src/middlewares/error.middleware.js",
      "src/middlewares/not-found.middleware.js",
    ]) {
      await assert.rejects(() => fs.stat(path.join(projectDir, removedFile)), {
        code: "ENOENT",
      });
    }

    const gitignore = await fs.readFile(
      path.join(projectDir, ".gitignore"),
      "utf8"
    );
    assert.match(gitignore, /^\.env$/m);
    assert.match(gitignore, /\.env\.\*/);
    assert.match(gitignore, /!\.env\.example/);
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("generates backend Modular project with --architecture modular --yes --skip-install", async () => {
  const tempDir = await createTestRunDir("rdk-cli-mod-");
  try {
    const res = await runCliProcess(
      [
        "create",
        "backend",
        "modular-api",
        "--architecture",
        "modular",
        "--yes",
        "--skip-install",
      ],
      tempDir
    );
    assert.equal(res.exitCode, 0);
    assert.equal(res.stderr, "");
    assert.match(res.stdout, /MODULAR \/ javascript \/ mongoose/);
    assert.match(res.stdout, /Created 13 files/);
    assert.match(res.stdout, /Skipped dependency installation/);
    assert.match(res.stdout, /Review or edit \.env/);

    const projectDir = path.join(tempDir, "modular-api");
    const pkg = JSON.parse(
      await fs.readFile(path.join(projectDir, "package.json"), "utf8")
    );
    assert.equal(pkg.name, "modular-api");
    assert.equal(pkg.main, "src/index.js");
    assert.equal(pkg.engines.node, ">=20.19.0");
    assert.equal(pkg.scripts.start, "node src/index.js");
    assert.equal(pkg.scripts.dev, "node --watch src/index.js");

    for (const expectedPath of [
      ".env",
      ".env.example",
      ".gitignore",
      "package.json",
      "README.md",
      "src/index.js",
      "src/config/database.js",
      "src/middlewares/logger.js",
      "src/utils/asyncHandler.js",
      "src/modules/user/user.model.js",
      "src/modules/user/user.service.js",
      "src/modules/user/user.controller.js",
      "src/modules/user/user.routes.js",
    ]) {
      const stat = await fs.stat(path.join(projectDir, expectedPath));
      assert.equal(stat.isFile(), true);
    }

    for (const absentPath of [
      "src/utils/AppError.js",
      "src/controllers",
      "src/models",
      "src/routes",
      "src/services",
    ]) {
      await assert.rejects(() => fs.stat(path.join(projectDir, absentPath)), {
        code: "ENOENT",
      });
    }
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("fails fast in non-TTY environment when create backend lacks --yes", async () => {
  const tempDir = await createTestRunDir("rdk-nontty-");
  try {
    const res = await runCliProcess(["create", "backend", "my-api"], tempDir);
    assert.equal(res.exitCode, 1);
    assert.match(res.stderr, /Interactive prompts require a terminal/);
    assert.match(res.stderr, /--yes/);

    const entries = await fs.readdir(tempDir);
    assert.deepEqual(entries, []);
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("returns exit code 1 with TTY guidance when create fullstack runs non-interactively without --yes", async () => {
  const res = await runCliProcess(["create", "fullstack"]);
  assert.equal(res.exitCode, 1);
  assert.equal(res.stdout, "");
  assert.match(res.stderr, /Interactive prompts require a terminal \(TTY\)/i);
  assert.match(res.stderr, /--yes/);
});

test("handles invalid commands, flags, project names, and non-empty directories safely", async () => {
  const missingType = await runCliProcess(["create"]);
  assert.equal(missingType.exitCode, 1);
  assert.match(missingType.stderr, /Error: Missing project type/);

  const unknownType = await runCliProcess(["create", "mobile"]);
  assert.equal(unknownType.exitCode, 1);
  assert.match(unknownType.stderr, /Error: Unknown project type "mobile"/);

  const unknownCmd = await runCliProcess(["deploy"]);
  assert.equal(unknownCmd.exitCode, 1);
  assert.match(unknownCmd.stderr, /Error: Unknown command "deploy"/);

  const unknownFlag = await runCliProcess(["--bogus"]);
  assert.equal(unknownFlag.exitCode, 1);
  assert.match(unknownFlag.stderr, /Error: Unknown option '--bogus'/);

  const traversal = await runCliProcess(["create", "frontend", "../escape"]);
  assert.equal(traversal.exitCode, 1);
  assert.match(traversal.stderr, /Error: Invalid project name "\.\.\/escape"/);

  const tempDir = await createTestRunDir("rdk-existing-");
  try {
    const existingDir = path.join(tempDir, "existing-app");
    await fs.mkdir(existingDir);
    await fs.writeFile(path.join(existingDir, "index.txt"), "safe", "utf8");

    const frontendCollision = await runCliProcess(
      ["create", "frontend", "existing-app"],
      tempDir
    );
    assert.equal(frontendCollision.exitCode, 1);
    assert.match(frontendCollision.stderr, /already exists and is not empty/);

    const backendNonTtyCollision = await runCliProcess(
      ["create", "backend", "existing-app"],
      tempDir
    );
    assert.equal(backendNonTtyCollision.exitCode, 1);
    assert.match(backendNonTtyCollision.stderr, /already exists and is not empty/);
    assert.doesNotMatch(
      backendNonTtyCollision.stderr,
      /Interactive prompts require a terminal/
    );

    const backendBadArch = await runCliProcess(
      ["create", "backend", "fresh-api", "--architecture", "hexagonal"],
      tempDir
    );
    assert.equal(backendBadArch.exitCode, 1);
    assert.match(backendBadArch.stderr, /Unsupported backend architecture/);

    const backendPartialConflict = await runCliProcess(
      ["create", "backend", "fresh-api", "--orm", "mongoose", "--prisma-version", "8"],
      tempDir
    );
    assert.equal(backendPartialConflict.exitCode, 1);
    assert.match(backendPartialConflict.stderr, /--prisma-version/);

    for (const validPartialArgs of [
      ["create", "backend", "fresh-api", "--language", "typescript"],
      ["create", "backend", "fresh-api", "--prisma-version", "8"],
    ]) {
      const partialTtyRes = await runCliProcess(validPartialArgs, tempDir);
      assert.equal(partialTtyRes.exitCode, 1);
      assert.match(partialTtyRes.stderr, /Interactive prompts require a terminal/);
    }

    const backendCollision = await runCliProcess(
      ["create", "backend", "existing-app", "--yes", "--skip-install"],
      tempDir
    );
    assert.equal(backendCollision.exitCode, 1);
    assert.match(backendCollision.stderr, /already exists and is not empty/);

    const preserved = await fs.readFile(
      path.join(existingDir, "index.txt"),
      "utf8"
    );
    assert.equal(preserved, "safe");
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("handles empty project name, cased project type, and conflicting version flags via CLI", async () => {
  const emptyName = await runCliProcess(["create", "frontend", ""]);
  assert.equal(emptyName.exitCode, 1);
  assert.match(emptyName.stderr, /Error: Project name cannot be empty/);

  const wrongCaseType = await runCliProcess(["create", "Frontend"]);
  assert.equal(wrongCaseType.exitCode, 1);
  assert.match(wrongCaseType.stderr, /Error: Unknown project type "Frontend"/);

  for (const args of [
    ["create", "-v"],
    ["create", "--version", "--help"],
    ["--version", "--help"],
    ["--yes"],
    ["--skip-install"],
  ]) {
    const res = await runCliProcess(args);
    assert.equal(res.exitCode, 1);
    assert.equal(res.stdout, "");
    assert.match(res.stderr, /Error:/);
  }

  // General CLI flags (--yes, --skip-install) work for create frontend; --skip-install without --yes fails non-TTY.
  const frontendTemp = await createTestRunDir("rdk-frontend-flags-");
  try {
    const skipWithoutYes = await runCliProcess(
      ["create", "frontend", "--skip-install"],
      frontendTemp
    );
    assert.equal(skipWithoutYes.exitCode, 1);
    assert.equal(skipWithoutYes.stdout, "");
    assert.match(skipWithoutYes.stderr, /Interactive prompts require a terminal/);

    const defaultYesRes = await runCliProcess(
      ["create", "frontend", "--yes", "--skip-install"],
      frontendTemp
    );
    assert.equal(defaultYesRes.exitCode, 0, defaultYesRes.stderr);
    assert.match(defaultYesRes.stdout, /Generating my-frontend \(MVC \/ javascript\)/);
    assert.match(defaultYesRes.stdout, /Created 9 files/);
    assert.doesNotMatch(defaultYesRes.stdout, /Review \.env/);
    assert.deepEqual(await fs.readdir(frontendTemp), ["my-frontend"]);
  } finally {
    await cleanupTestRunDir(frontendTemp);
  }

  // CLI database inference, case-insensitive enums, reserved names, and leading-hyphen names.
  const cliFixTemp = await createTestRunDir("rdk-cli-fixes-");
  try {
    const pgInferRes = await runCliProcess(
      [
        "create",
        "backend",
        "pg-inferred",
        "--database",
        "postgresql",
        "--prisma-version",
        "8",
        "--yes",
        "--skip-install",
      ],
      cliFixTemp
    );
    assert.equal(pgInferRes.exitCode, 0, pgInferRes.stderr);
    assert.match(pgInferRes.stdout, /MVC \/ javascript \/ prisma 8 \/ postgresql/);
    assert.match(pgInferRes.stdout, /Created 22 files/);

    const mongoInferRes = await runCliProcess(
      [
        "create",
        "backend",
        "mongo-inferred",
        "--database",
        "mongodb",
        "--yes",
        "--skip-install",
      ],
      cliFixTemp
    );
    assert.equal(mongoInferRes.exitCode, 0, mongoInferRes.stderr);
    assert.match(mongoInferRes.stdout, /MVC \/ javascript \/ mongoose \/ mongodb/);
    assert.match(mongoInferRes.stdout, /Created 18 files/);

    const casedEnumsRes = await runCliProcess(
      [
        "create",
        "backend",
        "cased-enums",
        "--architecture",
        "MODULAR",
        "--language",
        "TypeScript",
        "--orm",
        "PRISMA",
        "--prisma-version",
        "8",
        "--database",
        "PostgreSQL",
        "--yes",
        "--skip-install",
      ],
      cliFixTemp
    );
    assert.equal(casedEnumsRes.exitCode, 0, casedEnumsRes.stderr);
    assert.match(casedEnumsRes.stdout, /MODULAR \/ typescript \/ prisma 8 \/ postgresql/);
    assert.match(casedEnumsRes.stdout, /Created 18 files/);

    for (const args of [
      ["create", "backend", "pg-no-ver", "--database", "postgresql", "--yes"],
      ["create", "backend", "conflict", "--orm", "mongoose", "--database", "postgresql", "--yes"],
      ["create", "backend", "node_modules", "--yes"],
      ["create", "backend", ".git", "--yes"],
      ["create", "backend", ".env", "--yes"],
      ["create", "backend", "src", "--yes"],
      ["create", "backend", "dist", "--yes"],
      ["create", "backend", "-hyphen", "--yes"],
    ]) {
      const res = await runCliProcess(args, cliFixTemp);
      assert.equal(res.exitCode, 1);
      assert.equal(res.stdout, "");
      assert.match(res.stderr, /Error:/);
    }

    const hyphenRes = await runCliProcess(["create", "backend", "-hyphen"], cliFixTemp);
    assert.equal(hyphenRes.exitCode, 1);
    assert.match(hyphenRes.stderr, /Invalid project name "-hyphen"/);
  } finally {
    await cleanupTestRunDir(cliFixTemp);
  }

  // Unsupported frontend combinations, backend-specific flags, and Phase 5 React Modular generation via CLI.
  const badArchRes = await runCliProcess([
    "create",
    "frontend",
    "--architecture",
    "hexagonal",
  ]);
  assert.equal(badArchRes.exitCode, 1);
  assert.equal(badArchRes.stdout, "");
  assert.match(badArchRes.stderr, /Unsupported frontend architecture/i);

  const modTemp = await createTestRunDir("rdk-cli-frontend-modular-");
  try {
    const modJsRes = await runCliProcess(
      [
        "create",
        "frontend",
        "mod-js",
        "--architecture",
        "modular",
        "--yes",
        "--skip-install",
      ],
      modTemp
    );
    assert.equal(modJsRes.exitCode, 0, modJsRes.stderr);
    assert.equal(modJsRes.stderr, "");
    assert.match(modJsRes.stdout, /Generating mod-js \(MODULAR \/ javascript\)/);
    assert.match(modJsRes.stdout, /Created 9 files/);

    const modTsFullRes = await runCliProcess(
      [
        "create",
        "frontend",
        "mod-ts-full",
        "--architecture",
        "MODULAR",
        "--language",
        "TypeScript",
        "--router",
        "--axios",
        "--yes",
        "--skip-install",
      ],
      modTemp
    );
    assert.equal(modTsFullRes.exitCode, 0, modTsFullRes.stderr);
    assert.equal(modTsFullRes.stderr, "");
    assert.match(
      modTsFullRes.stdout,
      /MODULAR \/ typescript \+ router \+ axios/
    );
    assert.match(modTsFullRes.stdout, /Created 19 files/);

    const modTsPkg = JSON.parse(
      await fs.readFile(path.join(modTemp, "mod-ts-full/package.json"), "utf8")
    );
    assert.equal(modTsPkg.scripts.typecheck, "tsc --noEmit");
    assert.equal(Object.hasOwn(modTsPkg.devDependencies, "@types/node"), false);
    assert.equal(Object.hasOwn(modTsPkg.dependencies, "axios"), true);
    assert.equal(
      Object.hasOwn(modTsPkg.dependencies, "react-router-dom"),
      true
    );

    const twRes = await runCliProcess(
      [
        "create",
        "frontend",
        "tw-mod-ts-full",
        "--architecture",
        "modular",
        "--language",
        "TypeScript",
        "--styling",
        "Tailwind",
        "--router",
        "--axios",
        "--yes",
        "--skip-install",
      ],
      modTemp
    );
    assert.equal(twRes.exitCode, 0, twRes.stderr);
    assert.match(
      twRes.stdout,
      /MODULAR \/ typescript \+ tailwind \+ router \+ axios/
    );
    assert.match(twRes.stdout, /Created 19 files/);
    const twPkg = JSON.parse(
      await fs.readFile(
        path.join(modTemp, "tw-mod-ts-full/package.json"),
        "utf8"
      )
    );
    assert.equal(twPkg.devDependencies["@tailwindcss/vite"], "4.3.5");
    assert.equal(twPkg.devDependencies.tailwindcss, "4.3.5");
    assert.match(
      await fs.readFile(
        path.join(modTemp, "tw-mod-ts-full/vite.config.js"),
        "utf8"
      ),
      /@tailwindcss\/vite/
    );
    assert.match(
      await fs.readFile(
        path.join(modTemp, "tw-mod-ts-full/src/index.css"),
        "utf8"
      ),
      /^@import "tailwindcss";/
    );

    const modReduxRes = await runCliProcess(
      [
        "create",
        "frontend",
        "redux-mod-ts-full",
        "--architecture",
        "modular",
        "--language",
        "typescript",
        "--styling",
        "tailwind",
        "--state",
        "redux",
        "--router",
        "--axios",
        "--yes",
        "--skip-install",
      ],
      modTemp
    );
    assert.equal(modReduxRes.exitCode, 0, modReduxRes.stderr);
    assert.match(
      modReduxRes.stdout,
      /MODULAR \/ typescript \+ tailwind \+ redux \+ router \+ axios/
    );
    assert.match(modReduxRes.stdout, /Created 21 files/);
    const modReduxPkg = JSON.parse(
      await fs.readFile(
        path.join(modTemp, "redux-mod-ts-full/package.json"),
        "utf8"
      )
    );
    assert.equal(modReduxPkg.dependencies["@reduxjs/toolkit"], "2.17.0");
    assert.equal(modReduxPkg.dependencies["react-redux"], "9.3.3");
    assert.equal(
      (await fs.stat(path.join(modTemp, "redux-mod-ts-full/src/shared/store.ts"))).isFile(),
      true
    );
    assert.equal(
      (await fs.stat(path.join(modTemp, "redux-mod-ts-full/src/modules/counter/counterSlice.ts"))).isFile(),
      true
    );
  } finally {
    await cleanupTestRunDir(modTemp);
  }

  const tsTemp = await createTestRunDir("rdk-cli-frontend-ts-");
  try {
    const tsRes = await runCliProcess(
      [
        "create",
        "frontend",
        "ts-ui-full",
        "--language",
        "TypeScript",
        "--router",
        "--axios",
        "--yes",
        "--skip-install",
      ],
      tsTemp
    );
    assert.equal(tsRes.exitCode, 0, tsRes.stderr);
    assert.equal(tsRes.stderr, "");
    assert.match(tsRes.stdout, /MVC \/ typescript \+ router \+ axios/);
    assert.match(tsRes.stdout, /Created 18 files/);

    const tsPkg = JSON.parse(
      await fs.readFile(path.join(tsTemp, "ts-ui-full/package.json"), "utf8")
    );
    assert.equal(tsPkg.name, "ts-ui-full");
    assert.equal(tsPkg.scripts.typecheck, "tsc --noEmit");
    assert.equal(tsPkg.scripts.build, "tsc --noEmit && vite build");
    assert.equal(tsPkg.devDependencies.typescript, "6.0.3");
    assert.equal(Object.hasOwn(tsPkg.devDependencies, "@types/node"), false);
    assert.equal(Object.hasOwn(tsPkg.dependencies, "axios"), true);
    assert.equal(Object.hasOwn(tsPkg.dependencies, "react-router-dom"), true);
  } finally {
    await cleanupTestRunDir(tsTemp);
  }

  const invalidCliTemp = await createTestRunDir("rdk-cli-invalid-");
  try {
    for (const args of [
      ["create", "frontend", "--orm", "prisma"],
      ["create", "frontend", "--prisma-version", "8"],
      ["create", "frontend", "--database", "postgresql"],
    ]) {
      const res = await runCliProcess(args, invalidCliTemp);
      assert.equal(res.exitCode, 1);
      assert.equal(res.stdout, "");
      assert.match(res.stderr, /not supported for "frontend"/);
    }

    const badStateRes = await runCliProcess(
      ["create", "frontend", "--state", "zustand", "--yes", "--skip-install"],
      invalidCliTemp
    );
    assert.equal(badStateRes.exitCode, 1);
    assert.equal(badStateRes.stdout, "");
    assert.match(badStateRes.stderr, /Unsupported frontend state/i);

    for (const args of [
      ["create", "backend", "my-api", "--styling", "tailwind", "--yes", "--skip-install"],
      ["create", "backend", "my-api", "--state", "redux", "--yes", "--skip-install"],
      ["create", "backend", "my-api", "--router", "--yes", "--skip-install"],
      ["create", "backend", "my-api", "--axios", "--yes", "--skip-install"],
    ]) {
      const res = await runCliProcess(args, invalidCliTemp);
      assert.equal(res.exitCode, 1);
      assert.equal(res.stdout, "");
      assert.match(res.stderr, /Frontend option.*not supported for "backend"/);
    }

    const fullstackReduxRes = await runCliProcess(
      ["create", "fullstack", "my-app", "--state", "redux"],
      invalidCliTemp
    );
    assert.equal(fullstackReduxRes.exitCode, 1);
    assert.equal(fullstackReduxRes.stdout, "");
    assert.match(
      fullstackReduxRes.stderr,
      /Interactive prompts require a terminal \(TTY\)/i
    );

    const fsMongoNeedsExplicitOrm = await runCliProcess(
      [
        "create",
        "fullstack",
        "my-app",
        "--backend-language",
        "typescript",
        "--database",
        "mongodb",
        "--yes",
        "--skip-install",
      ],
      invalidCliTemp
    );
    assert.equal(fsMongoNeedsExplicitOrm.exitCode, 1);
    assert.equal(fsMongoNeedsExplicitOrm.stdout, "");
    assert.match(fsMongoNeedsExplicitOrm.stderr, /explicit ORM selection/);

    const beMongoNeedsExplicitOrm = await runCliProcess(
      [
        "create",
        "backend",
        "my-api",
        "--language",
        "typescript",
        "--database",
        "mongodb",
        "--yes",
        "--skip-install",
      ],
      invalidCliTemp
    );
    assert.equal(beMongoNeedsExplicitOrm.exitCode, 1);
    assert.equal(beMongoNeedsExplicitOrm.stdout, "");
    assert.match(beMongoNeedsExplicitOrm.stderr, /explicit ORM selection/);

    const beMongoPartialNonTty = await runCliProcess(
      [
        "create",
        "backend",
        "my-api",
        "--language",
        "typescript",
        "--database",
        "mongodb",
      ],
      invalidCliTemp
    );
    assert.equal(beMongoPartialNonTty.exitCode, 1);
    assert.match(beMongoPartialNonTty.stderr, /explicit ORM selection/);

    const beMongoValidPartialNonTty = await runCliProcess(
      [
        "create",
        "backend",
        "my-api",
        "--language",
        "typescript",
        "--orm",
        "mongoose",
      ],
      invalidCliTemp
    );
    assert.equal(beMongoValidPartialNonTty.exitCode, 1);
    assert.match(
      beMongoValidPartialNonTty.stderr,
      /Interactive prompts require a terminal \(TTY\)/
    );

    const tsDefaultNeedsPrismaVersion = await runCliProcess(
      ["create", "backend", "my-api", "--language", "typescript", "--yes", "--skip-install"],
      invalidCliTemp
    );
    assert.equal(tsDefaultNeedsPrismaVersion.exitCode, 1);
    assert.match(tsDefaultNeedsPrismaVersion.stderr, /--prisma-version/);

    for (const args of [
      ["create", "backend", "my-api", "--architecture", "invalid", "--yes", "--skip-install"],
      ["create", "backend", "my-api", "--architecture"],
      ["create", "backend", "my-api", "--orm", "prisma", "--yes", "--skip-install"],
      ["create", "backend", "my-api", "--language", "typescript", "--yes", "--skip-install"],
      ["create", "backend", "my-api", "--language", "typescript", "--orm", "mongoose", "--prisma-version", "8", "--yes", "--skip-install"],
      ["create", "backend", "my-api", "--prisma-version", "8", "--yes", "--skip-install"],
      ["create", "backend", "my-api", "--orm", "prisma", "--prisma-version", "9", "--yes", "--skip-install"],
      ["create", "backend", "my-api", "--orm", "prisma", "--prisma-version", "7", "--database", "mongodb", "--yes", "--skip-install"],
      ["create", "fullstack", "my-app", "--backend-language", "typescript", "--orm", "mongoose", "--prisma-version", "8", "--yes", "--skip-install"],
    ]) {
      const res = await runCliProcess(args, invalidCliTemp);
      assert.equal(res.exitCode, 1);
      assert.equal(res.stdout, "");
      assert.match(res.stderr, /Error:/);
    }

    assert.deepEqual(await fs.readdir(invalidCliTemp), []);
  } finally {
    await cleanupTestRunDir(invalidCliTemp);
  }
});

test("generates all eight Prisma 7 and Prisma 8 CLI combinations with --yes --skip-install", async () => {
  const tempDir = await createTestRunDir("rdk-cli-prisma-");
  try {
    const combinations = [
      {
        name: "mvc-js-p7",
        arch: "mvc",
        lang: "javascript",
        prisma: "7",
        expectedCount: 19,
        nextCmd: /npm run db:migrate/,
      },
      {
        name: "mvc-ts-p7",
        arch: "mvc",
        lang: "typescript",
        prisma: "7",
        expectedCount: 20,
        nextCmd: /npm run db:migrate/,
      },
      {
        name: "mod-js-p7",
        arch: "modular",
        lang: "javascript",
        prisma: "7",
        expectedCount: 14,
        nextCmd: /npm run db:migrate/,
      },
      {
        name: "mod-ts-p7",
        arch: "modular",
        lang: "typescript",
        prisma: "7",
        expectedCount: 15,
        nextCmd: /npm run db:migrate/,
      },
      {
        name: "mvc-js-p8",
        arch: "mvc",
        lang: "javascript",
        prisma: "8",
        expectedCount: 22,
        nextCmd: /npm run db:init/,
      },
      {
        name: "mvc-ts-p8",
        arch: "mvc",
        lang: "typescript",
        prisma: "8",
        expectedCount: 23,
        nextCmd: /npm run db:init/,
      },
      {
        name: "mod-js-p8",
        arch: "modular",
        lang: "javascript",
        prisma: "8",
        expectedCount: 17,
        nextCmd: /npm run db:init/,
      },
      {
        name: "mod-ts-p8",
        arch: "modular",
        lang: "typescript",
        prisma: "8",
        expectedCount: 18,
        nextCmd: /npm run db:init/,
      },
    ];

    for (const combo of combinations) {
      const res = await runCliProcess(
        [
          "create",
          "backend",
          combo.name,
          "--architecture",
          combo.arch,
          "--language",
          combo.lang,
          "--orm",
          "prisma",
          "--prisma-version",
          combo.prisma,
          "--yes",
          "--skip-install",
        ],
        tempDir
      );
      assert.equal(res.exitCode, 0, res.stderr);
      assert.equal(res.stderr, "");
      assert.match(res.stdout, new RegExp(`Created ${combo.expectedCount} files`));
      assert.match(res.stdout, combo.nextCmd);
      assert.match(res.stdout, /Skipped dependency installation/);

      const pkg = JSON.parse(
        await fs.readFile(path.join(tempDir, combo.name, "package.json"), "utf8")
      );
      assert.equal(pkg.name, combo.name);
      assert.equal(
        pkg.main,
        combo.lang === "typescript" ? "dist/index.js" : "src/index.js"
      );
    }
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("runCli handles unexpected errors and gates stack traces behind RDK_DEBUG=1", async () => {
  const previousDebug = process.env.RDK_DEBUG;

  try {
    delete process.env.RDK_DEBUG;
    let stderrWithoutDebug = "";
    const codeWithoutDebug = await runCli(["--help"], {
      io: {
        stdout: {
          write() {
            throw new Error("stream write failed");
          },
        },
        stderr: {
          write(chunk) {
            stderrWithoutDebug += chunk;
          },
        },
      },
    });
    assert.equal(codeWithoutDebug, 1);
    assert.match(stderrWithoutDebug, /Error: Unexpected error: stream write failed/);
    assert.doesNotMatch(stderrWithoutDebug, /\n\s+at /);

    process.env.RDK_DEBUG = "1";
    let stderrWithDebug = "";
    const codeWithDebug = await runCli(["--help"], {
      io: {
        stdout: {
          write() {
            throw new Error("stream write failed");
          },
        },
        stderr: {
          write(chunk) {
            stderrWithDebug += chunk;
          },
        },
      },
    });
    assert.equal(codeWithDebug, 1);
    assert.match(stderrWithDebug, /Error: Unexpected error: stream write failed/);
    assert.match(stderrWithDebug, /\n\s+at /);
  } finally {
    if (previousDebug === undefined) {
      delete process.env.RDK_DEBUG;
    } else {
      process.env.RDK_DEBUG = previousDebug;
    }
  }
});

test("interactive frontend CLI prompts support Redux state selection and default none", async () => {
  const tempDir = await createTestRunDir("rdk-cli-redux-prompt-");
  try {
    let stdoutText = "";
    const stdin = Readable.from(["1\n", "1\n", "1\n", "2\n", "n\n", "n\n", "n\n"]);
    Object.defineProperty(stdin, "isTTY", { value: true });

    const code = await runCli(["create", "frontend", "prompt-redux-ui"], {
      cwd: tempDir,
      io: {
        stdin,
        stdout: {
          write(chunk) {
            stdoutText += String(chunk);
          },
        },
        stderr: { write() {} },
      },
    });

    assert.equal(code, 0);
    assert.match(stdoutText, /Select state management:/);
    assert.match(stdoutText, /1\) None \(local React state\)/);
    assert.match(stdoutText, /2\) Redux Toolkit/);
    assert.match(stdoutText, /State:\s+redux/);
    assert.match(stdoutText, /Project creation cancelled\./);

    let defaultStdout = "";
    const defaultStdin = Readable.from(["", "", "", "", "", "", "n"].map((l) => `${l}\n`));
    Object.defineProperty(defaultStdin, "isTTY", { value: true });

    const defaultCode = await runCli(["create", "frontend", "prompt-default-ui"], {
      cwd: tempDir,
      io: {
        stdin: defaultStdin,
        stdout: {
          write(chunk) {
            defaultStdout += String(chunk);
          },
        },
        stderr: { write() {} },
      },
    });

    assert.equal(defaultCode, 0);
    assert.match(defaultStdout, /State:\s+none/);
    assert.match(defaultStdout, /Project creation cancelled\./);
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

async function packNpmTarball(packDir) {
  const npmExecPath =
    process.env.npm_execpath &&
    process.env.npm_execpath.toLowerCase().endsWith(".js")
      ? process.env.npm_execpath
      : path.join(
          path.dirname(process.execPath),
          "node_modules",
          "npm",
          "bin",
          "npm-cli.js"
        );

  let hasNpmCliJs = false;
  try {
    await fs.access(npmExecPath);
    hasNpmCliJs = true;
  } catch {
    hasNpmCliJs = false;
  }

  if (hasNpmCliJs) {
    await execFileAsync(
      process.execPath,
      [npmExecPath, "pack", "--pack-destination", packDir],
      { cwd: REPO_ROOT }
    );
  } else {
    const command =
      process.platform === "win32" ? process.env.ComSpec || "cmd.exe" : "npm";
    const args =
      process.platform === "win32"
        ? ["/d", "/s", "/c", `npm pack --pack-destination "${packDir}"`]
        : ["pack", "--pack-destination", packDir];
    await execFileAsync(command, args, { cwd: REPO_ROOT });
  }

  const packedFiles = (await fs.readdir(packDir)).filter((name) =>
    name.endsWith(".tgz")
  );
  assert.equal(packedFiles.length, 1);
  return path.join(packDir, packedFiles[0]);
}

async function extractTarball(tgzPath, extractDir) {
  const tar = zlib.gunzipSync(await fs.readFile(tgzPath));
  const resolvedRoot = path.resolve(extractDir);
  const entryPaths = [];
  let offset = 0;

  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) {
      break;
    }

    const name = header
      .subarray(0, 100)
      .toString("utf8")
      .replace(/\0.*$/, "");
    const prefix = header
      .subarray(345, 500)
      .toString("utf8")
      .replace(/\0.*$/, "");
    const relPath = prefix ? `${prefix}/${name}` : name;
    const typeFlag = header.subarray(156, 157).toString("utf8");
    const size = Number.parseInt(
      header
        .subarray(124, 136)
        .toString("utf8")
        .replace(/\0.*$/, "")
        .trim() || "0",
      8
    );
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    offset = dataStart + Math.ceil(size / 512) * 512;

    if (typeFlag === "5" || (typeFlag && typeFlag !== "0" && typeFlag !== "\0")) {
      continue;
    }

    const destPath = path.resolve(resolvedRoot, relPath);
    const safeRel = path.relative(resolvedRoot, destPath);
    if (!safeRel || safeRel.startsWith("..") || path.isAbsolute(safeRel)) {
      throw new Error(`Refusing unsafe tarball entry path "${relPath}".`);
    }

    await fs.mkdir(path.dirname(destPath), { recursive: true });
    await fs.writeFile(destPath, tar.subarray(dataStart, dataEnd));
    entryPaths.push(relPath);
  }

  return entryPaths;
}

test("packed npm tarball includes all 16 gitignore templates and generates .gitignore for all backend and frontend templates", async () => {
  const tempDir = await createTestRunDir("rdk-tarball-");
  try {
    const packDir = path.join(tempDir, "pack");
    const extractDir = path.join(tempDir, "unpacked");
    const outDir = path.join(tempDir, "generated");
    await fs.mkdir(packDir, { recursive: true });
    await fs.mkdir(extractDir, { recursive: true });
    await fs.mkdir(outDir, { recursive: true });

    const tgzPath = await packNpmTarball(packDir);
    const entries = await extractTarball(tgzPath, extractDir);

    const expectedTemplateDirs = [
      "package/src/templates/backend/modular/js",
      "package/src/templates/backend/modular/ts",
      "package/src/templates/backend/modular/js-prisma7",
      "package/src/templates/backend/modular/js-prisma8",
      "package/src/templates/backend/modular/ts-prisma7",
      "package/src/templates/backend/modular/ts-prisma8",
      "package/src/templates/backend/mvc/js",
      "package/src/templates/backend/mvc/ts",
      "package/src/templates/backend/mvc/js-prisma7",
      "package/src/templates/backend/mvc/js-prisma8",
      "package/src/templates/backend/mvc/ts-prisma7",
      "package/src/templates/backend/mvc/ts-prisma8",
      "package/src/templates/frontend/modular/js",
      "package/src/templates/frontend/modular/ts",
      "package/src/templates/frontend/mvc/js",
      "package/src/templates/frontend/mvc/ts",
    ];

    for (const dir of expectedTemplateDirs) {
      assert.equal(
        entries.includes(`${dir}/gitignore.tmpl`),
        true,
        `Expected ${dir}/gitignore.tmpl in packed npm tarball`
      );
      assert.equal(
        entries.includes(`${dir}/.gitignore`),
        false,
        `Unexpected raw .gitignore file ${dir}/.gitignore in packed npm tarball`
      );
    }

    const packedBin = path.join(extractDir, "package", "bin", "rdk.js");
    const matrix = [
      ["be-mvc-mongoose", ["create", "backend", "be-mvc-mongoose", "--yes", "--skip-install"]],
      ["be-mvc-ts-mongoose", ["create", "backend", "be-mvc-ts-mongoose", "--language", "typescript", "--orm", "mongoose", "--yes", "--skip-install"]],
      ["be-mod-mongoose", ["create", "backend", "be-mod-mongoose", "--architecture", "modular", "--yes", "--skip-install"]],
      ["be-mod-ts-mongoose", ["create", "backend", "be-mod-ts-mongoose", "--architecture", "modular", "--language", "typescript", "--orm", "mongoose", "--yes", "--skip-install"]],
      ["be-mvc-js-p7", ["create", "backend", "be-mvc-js-p7", "--orm", "prisma", "--prisma-version", "7", "--yes", "--skip-install"]],
      ["be-mvc-ts-p7", ["create", "backend", "be-mvc-ts-p7", "--language", "typescript", "--orm", "prisma", "--prisma-version", "7", "--yes", "--skip-install"]],
      ["be-mod-js-p7", ["create", "backend", "be-mod-js-p7", "--architecture", "modular", "--orm", "prisma", "--prisma-version", "7", "--yes", "--skip-install"]],
      ["be-mod-ts-p7", ["create", "backend", "be-mod-ts-p7", "--architecture", "modular", "--language", "typescript", "--orm", "prisma", "--prisma-version", "7", "--yes", "--skip-install"]],
      ["be-mvc-js-p8", ["create", "backend", "be-mvc-js-p8", "--orm", "prisma", "--prisma-version", "8", "--yes", "--skip-install"]],
      ["be-mvc-ts-p8", ["create", "backend", "be-mvc-ts-p8", "--language", "typescript", "--orm", "prisma", "--prisma-version", "8", "--yes", "--skip-install"]],
      ["be-mod-js-p8", ["create", "backend", "be-mod-js-p8", "--architecture", "modular", "--orm", "prisma", "--prisma-version", "8", "--yes", "--skip-install"]],
      ["be-mod-ts-p8", ["create", "backend", "be-mod-ts-p8", "--architecture", "modular", "--language", "typescript", "--orm", "prisma", "--prisma-version", "8", "--yes", "--skip-install"]],
      ["fe-mvc-js", ["create", "frontend", "fe-mvc-js", "--yes", "--skip-install"]],
      ["fe-mvc-ts", ["create", "frontend", "fe-mvc-ts", "--language", "typescript", "--axios", "--yes", "--skip-install"]],
      ["fe-mod-js", ["create", "frontend", "fe-mod-js", "--architecture", "modular", "--router", "--yes", "--skip-install"]],
      ["fe-mod-ts", ["create", "frontend", "fe-mod-ts", "--architecture", "modular", "--language", "typescript", "--styling", "tailwind", "--state", "redux", "--router", "--axios", "--yes", "--skip-install"]],
    ];

    for (const [name, args] of matrix) {
      const { stdout, stderr } = await execFileAsync(
        process.execPath,
        [packedBin, ...args],
        { cwd: outDir }
      );
      assert.equal(stderr, "");
      assert.match(stdout, /Created \d+ files/);

      const projectDir = path.join(outDir, name);
      const gitignore = await fs.readFile(path.join(projectDir, ".gitignore"), "utf8");
      assert.match(gitignore, /^node_modules\/$/m);
      assert.match(gitignore, /^\.env$/m);
      assert.match(gitignore, /^\.env\.\*$/m);
      assert.match(gitignore, /^!\.env\.example$/m);

      await assert.rejects(() => fs.stat(path.join(projectDir, "gitignore.tmpl")), {
        code: "ENOENT",
      });
    }
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("rejects fullstack-specific flags on standalone frontend/backend commands and preserves --no-axios on frontend", async () => {
  const tempDir = await createTestRunDir("rdk-cli-fs-flags-");
  try {
    for (const [args, pattern] of [
      [["create", "frontend", "my-ui", "--frontend-architecture", "modular", "--yes", "--skip-install"], /--frontend-architecture/],
      [["create", "frontend", "my-ui", "--backend-architecture", "mvc", "--yes", "--skip-install"], /--backend-architecture/],
      [["create", "frontend", "my-ui", "--frontend-language", "typescript", "--yes", "--skip-install"], /--frontend-language/],
      [["create", "frontend", "my-ui", "--backend-language", "javascript", "--yes", "--skip-install"], /--backend-language/],
      [["create", "backend", "my-api", "--frontend-architecture", "mvc", "--yes", "--skip-install"], /--frontend-architecture/],
      [["create", "backend", "my-api", "--backend-architecture", "modular", "--yes", "--skip-install"], /--backend-architecture/],
      [["create", "backend", "my-api", "--frontend-language", "typescript", "--yes", "--skip-install"], /--frontend-language/],
      [["create", "backend", "my-api", "--backend-language", "javascript", "--yes", "--skip-install"], /--backend-language/],
      [["create", "backend", "my-api", "--no-axios", "--yes", "--skip-install"], /--no-axios/],
    ]) {
      const res = await runCliProcess(args, tempDir);
      assert.equal(res.exitCode, 1, `Expected exitCode 1 for ${args.join(" ")}`);
      assert.match(res.stderr, pattern);
    }

    const noAxiosRes = await runCliProcess(
      ["create", "frontend", "ui-no-axios", "--no-axios", "--yes", "--skip-install"],
      tempDir
    );
    assert.equal(noAxiosRes.exitCode, 0);
    assert.equal(noAxiosRes.stderr, "");
    assert.match(noAxiosRes.stdout, /Created 9 files/);
    await assert.rejects(() =>
      fs.stat(path.join(tempDir, "ui-no-axios", ".env"))
    );
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("root and create --help document fullstack generator and fullstack flags", async () => {
  const rootHelp = await runCliProcess(["--help"]);
  assert.equal(rootHelp.exitCode, 0);
  assert.equal(rootHelp.stderr, "");
  assert.match(rootHelp.stdout, /fullstack\s+React \+ Express repository/i);

  const createHelp = await runCliProcess(["create", "--help"]);
  assert.equal(createHelp.exitCode, 0);
  assert.equal(createHelp.stderr, "");
  assert.match(createHelp.stdout, /fullstack \(implemented - React \+ Express\)/i);
  assert.match(createHelp.stdout, /--frontend-architecture/);
  assert.match(createHelp.stdout, /--backend-architecture/);
  assert.match(createHelp.stdout, /--frontend-language/);
  assert.match(createHelp.stdout, /--backend-language/);
  assert.match(createHelp.stdout, /--no-axios/);
});

test("create fullstack supports --yes defaults, cross-flags, and --no-axios", async () => {
  const tempDir = await createTestRunDir("rdk-cli-fs-");
  try {
    const defaultRes = await runCliProcess(
      ["create", "fullstack", "fs-default", "--yes", "--skip-install"],
      tempDir
    );
    assert.equal(defaultRes.exitCode, 0, defaultRes.stderr);
    assert.equal(defaultRes.stderr, "");
    assert.match(
      defaultRes.stdout,
      /Generating fs-default \(client: MVC\/javascript, server: MVC\/javascript\/mongoose\)/
    );
    assert.match(defaultRes.stdout, /Skipped dependency installation/);
    assert.match(defaultRes.stdout, /npm run install:all/);
    assert.match(defaultRes.stdout, /npm run server/);
    assert.match(defaultRes.stdout, /npm run client/);

    const defaultRootPkg = JSON.parse(
      await fs.readFile(path.join(tempDir, "fs-default", "package.json"), "utf8")
    );
    assert.equal(defaultRootPkg.name, "fs-default");
    assert.equal(defaultRootPkg.private, true);
    assert.equal(defaultRootPkg.scripts["install:all"], "npm --prefix server install && npm --prefix client install");
    assert.equal(defaultRootPkg.scripts["typecheck:client"], undefined);

    const defaultClientPkg = JSON.parse(
      await fs.readFile(path.join(tempDir, "fs-default", "client", "package.json"), "utf8")
    );
    assert.equal(defaultClientPkg.name, "fs-default-client");
    assert.ok(defaultClientPkg.dependencies.axios);

    const defaultServerPkg = JSON.parse(
      await fs.readFile(path.join(tempDir, "fs-default", "server", "package.json"), "utf8")
    );
    assert.equal(defaultServerPkg.name, "fs-default-server");
    assert.ok(defaultServerPkg.dependencies.mongoose);
    assert.ok(defaultServerPkg.dependencies.cors);

    const defaultClientEnv = await fs.readFile(
      path.join(tempDir, "fs-default", "client", ".env"),
      "utf8"
    );
    assert.match(defaultClientEnv, /^VITE_API_BASE_URL=http:\/\/localhost:5000\/api$/m);

    const defaultServerEnv = await fs.readFile(
      path.join(tempDir, "fs-default", "server", ".env"),
      "utf8"
    );
    assert.match(defaultServerEnv, /^CORS_ORIGIN=http:\/\/localhost:5173$/m);

    const mixedRes = await runCliProcess(
      [
        "create",
        "fullstack",
        "fs-mixed",
        "--architecture",
        "modular",
        "--frontend-language",
        "typescript",
        "--backend-language",
        "typescript",
        "--prisma-version",
        "8",
        "--no-axios",
        "--yes",
        "--skip-install",
      ],
      tempDir
    );
    assert.equal(mixedRes.exitCode, 0, mixedRes.stderr);
    assert.equal(mixedRes.stderr, "");

    const mixedRootPkg = JSON.parse(
      await fs.readFile(path.join(tempDir, "fs-mixed", "package.json"), "utf8")
    );
    assert.equal(mixedRootPkg.scripts["typecheck:client"], "npm --prefix client run typecheck");
    assert.equal(
      mixedRootPkg.scripts.build,
      "npm --prefix server run build && npm --prefix client run build"
    );

    const mixedClientPkg = JSON.parse(
      await fs.readFile(path.join(tempDir, "fs-mixed", "client", "package.json"), "utf8")
    );
    assert.equal(mixedClientPkg.dependencies.axios, undefined);
    await assert.rejects(() =>
      fs.stat(path.join(tempDir, "fs-mixed", "client", ".env"))
    );

    const mixedServerPkg = JSON.parse(
      await fs.readFile(path.join(tempDir, "fs-mixed", "server", "package.json"), "utf8")
    );
    assert.ok(mixedServerPkg.dependencies.cors);
    assert.ok(mixedServerPkg.devDependencies["@types/cors"]);
    assert.ok(mixedServerPkg.dependencies["@prisma/orm-postgres"]);

    const missingPrismaRes = await runCliProcess(
      [
        "create",
        "fullstack",
        "fs-missing-pv",
        "--backend-language",
        "typescript",
        "--yes",
        "--skip-install",
      ],
      tempDir
    );
    assert.equal(missingPrismaRes.exitCode, 1);
    assert.match(missingPrismaRes.stderr, /--prisma-version/);
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("packed npm tarball includes fullstack templates and generates .gitignore files", async () => {
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const execFileAsync = promisify(execFile);

  const tempDir = await createTestRunDir("rdk-tarball-fs-");
  try {
    const packDir = path.join(tempDir, "pack");
    const extractDir = path.join(tempDir, "extract");
    const workDir = path.join(tempDir, "work");
    await fs.mkdir(packDir, { recursive: true });
    await fs.mkdir(extractDir, { recursive: true });
    await fs.mkdir(workDir, { recursive: true });

    const repoRoot = fileURLToPath(new URL("..", import.meta.url));
    const npmCmd = process.platform === "win32" ? "cmd.exe" : "npm";
    const npmArgs =
      process.platform === "win32"
        ? ["/d", "/s", "/c", "npm", "pack", "--json", "--pack-destination", packDir]
        : ["pack", "--json", "--pack-destination", packDir];

    const { stdout: packStdout } = await execFileAsync(npmCmd, npmArgs, {
      cwd: repoRoot,
    });
    const packMetadata = JSON.parse(packStdout);
    const packEntry = Array.isArray(packMetadata)
      ? packMetadata[0]
      : packMetadata["ravinder-devkit-cli"] || Object.values(packMetadata)[0];
    const tarballName = packEntry?.filename;
    assert.ok(tarballName, "Expected npm pack to output tarball filename");

    const packedPaths = (packEntry?.files || []).map((entry) => entry.path);
    assert.ok(packedPaths.includes("src/templates/fullstack/package.json.tmpl"));
    assert.ok(packedPaths.includes("src/templates/fullstack/gitignore.tmpl"));
    assert.ok(packedPaths.includes("src/templates/fullstack/README.md"));

    const relativeTarball = path.relative(extractDir, path.join(packDir, tarballName));
    await execFileAsync("tar", ["-xzf", relativeTarball], {
      cwd: extractDir,
    });

    const packedBin = path.join(extractDir, "package", "bin", "rdk.js");
    const nodeRes = await execFileAsync(
      process.execPath,
      [packedBin, "create", "fullstack", "packed-fs-app", "--yes", "--skip-install"],
      { cwd: workDir }
    );
    assert.match(nodeRes.stdout, /Created .*files/i);

    const projectDir = path.join(workDir, "packed-fs-app");
    for (const expectedGitignore of [
      path.join(projectDir, ".gitignore"),
      path.join(projectDir, "client", ".gitignore"),
      path.join(projectDir, "server", ".gitignore"),
    ]) {
      const content = await fs.readFile(expectedGitignore, "utf8");
      assert.match(content, /node_modules\//);
    }

    await assert.rejects(() =>
      fs.stat(path.join(projectDir, "gitignore.tmpl"))
    );
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("CLI supports Mongoose + TypeScript for backend (MVC & Modular) and fullstack with --yes and interactive prompts", async () => {
  const tempDir = await createTestRunDir("rdk-cli-ts-mongoose-");
  try {
    const mvcRes = await runCliProcess(
      [
        "create",
        "backend",
        "mvc-ts-mongo",
        "--language",
        "typescript",
        "--orm",
        "mongoose",
        "--yes",
        "--skip-install",
      ],
      tempDir
    );
    assert.equal(mvcRes.exitCode, 0, mvcRes.stderr);
    assert.equal(mvcRes.stderr, "");
    assert.match(mvcRes.stdout, /MVC \/ typescript \/ mongoose \/ mongodb/);
    assert.match(mvcRes.stdout, /Created 19 files/);
    assert.match(mvcRes.stdout, /npm run dev/);

    const mvcPkg = JSON.parse(
      await fs.readFile(path.join(tempDir, "mvc-ts-mongo", "package.json"), "utf8")
    );
    assert.equal(mvcPkg.main, "dist/index.js");
    assert.equal(mvcPkg.scripts.build, "tsc");
    assert.equal(mvcPkg.scripts.start, "node dist/index.js");
    assert.equal(Object.hasOwn(mvcPkg.devDependencies, "@types/mongoose"), false);

    const modRes = await runCliProcess(
      [
        "create",
        "backend",
        "mod-ts-mongo",
        "--architecture",
        "modular",
        "--language",
        "typescript",
        "--orm",
        "mongoose",
        "--yes",
        "--skip-install",
      ],
      tempDir
    );
    assert.equal(modRes.exitCode, 0, modRes.stderr);
    assert.equal(modRes.stderr, "");
    assert.match(modRes.stdout, /MODULAR \/ typescript \/ mongoose \/ mongodb/);
    assert.match(modRes.stdout, /Created 14 files/);

    const fsMvcRes = await runCliProcess(
      [
        "create",
        "fullstack",
        "fs-ts-mongo",
        "--backend-language",
        "typescript",
        "--orm",
        "mongoose",
        "--yes",
        "--skip-install",
      ],
      tempDir
    );
    assert.equal(fsMvcRes.exitCode, 0, fsMvcRes.stderr);
    assert.equal(fsMvcRes.stderr, "");
    assert.match(
      fsMvcRes.stdout,
      /Generating fs-ts-mongo \(client: MVC\/javascript, server: MVC\/typescript\/mongoose\)/
    );

    const fsRootPkg = JSON.parse(
      await fs.readFile(path.join(tempDir, "fs-ts-mongo", "package.json"), "utf8")
    );
    assert.equal(
      fsRootPkg.scripts.build,
      "npm --prefix server run build && npm --prefix client run build"
    );
    const fsServerPkg = JSON.parse(
      await fs.readFile(
        path.join(tempDir, "fs-ts-mongo", "server", "package.json"),
        "utf8"
      )
    );
    assert.ok(fsServerPkg.dependencies.mongoose);
    assert.ok(fsServerPkg.dependencies.cors);
    assert.ok(fsServerPkg.devDependencies["@types/cors"]);

    const fsModNoAxiosRes = await runCliProcess(
      [
        "create",
        "fullstack",
        "fs-mod-ts-mongo",
        "--architecture",
        "modular",
        "--frontend-language",
        "typescript",
        "--backend-language",
        "typescript",
        "--orm",
        "mongoose",
        "--no-axios",
        "--yes",
        "--skip-install",
      ],
      tempDir
    );
    assert.equal(fsModNoAxiosRes.exitCode, 0, fsModNoAxiosRes.stderr);
    assert.match(
      fsModNoAxiosRes.stdout,
      /Generating fs-mod-ts-mongo \(client: MODULAR\/typescript, server: MODULAR\/typescript\/mongoose\)/
    );
    const fsModClientPkg = JSON.parse(
      await fs.readFile(
        path.join(tempDir, "fs-mod-ts-mongo", "client", "package.json"),
        "utf8"
      )
    );
    assert.equal(fsModClientPkg.dependencies.axios, undefined);

    // Interactive backend CLI flow selecting TypeScript + Mongoose
    let bePromptOut = "";
    const beStdin = Readable.from(["2\n", "2\n", "2\n", "1\n", "y\n"]);
    Object.defineProperty(beStdin, "isTTY", { value: true });
    const beInteractiveCode = await runCli(
      ["create", "backend", "prompt-ts-mongo", "--skip-install"],
      {
        cwd: tempDir,
        io: {
          stdin: beStdin,
          stdout: {
            write(chunk) {
              bePromptOut += String(chunk);
            },
          },
          stderr: { write() {} },
        },
      }
    );
    assert.equal(beInteractiveCode, 0);
    assert.match(bePromptOut, /Language:\s+typescript/);
    assert.match(bePromptOut, /ORM:\s+Mongoose/);
    assert.match(bePromptOut, /Created 14 files/);
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

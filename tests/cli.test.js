import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { runCli } from "../src/commands/index.js";

const execFileAsync = promisify(execFile);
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
    assert.match(res.stdout, /--orm/);
    assert.match(res.stdout, /--prisma-version/);
    assert.match(res.stdout, /--database/);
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

test("rejects unimplemented frontend honestly and generates backend MVC project with --yes --skip-install", async () => {
  const tempDir = await createTestRunDir("rdk cli spaces ");
  try {
    const frontendRes = await runCliProcess(["create", "frontend"], tempDir);
    assert.equal(frontendRes.exitCode, 1);
    assert.equal(frontendRes.stdout, "");
    assert.match(frontendRes.stderr, /"frontend" is not implemented yet/i);
    assert.match(frontendRes.stderr, /rdk create backend/);

    const entriesBeforeBackend = await fs.readdir(tempDir);
    assert.deepEqual(entriesBeforeBackend, []);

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

    const entriesAfterBackend = await fs.readdir(tempDir);
    assert.deepEqual(entriesAfterBackend, ["my-api"]);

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

test("returns exit code 1 with clear message for planned fullstack command", async () => {
  const res = await runCliProcess(["create", "fullstack"]);
  assert.equal(res.exitCode, 1);
  assert.equal(res.stdout, "");
  assert.match(res.stderr, /Error:.*fullstack.*planned for a future phase/i);
  assert.match(res.stderr, /Hint:/);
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

  // General CLI flags (--yes, --skip-install) on unimplemented create frontend still exit 1 without claiming success.
  const frontendTemp = await createTestRunDir("rdk-frontend-flags-");
  try {
    for (const args of [
      ["create", "frontend", "--yes"],
      ["create", "frontend", "--skip-install"],
      ["create", "frontend", "my-ui", "--yes", "--skip-install"],
    ]) {
      const res = await runCliProcess(args, frontendTemp);
      assert.equal(res.exitCode, 1);
      assert.equal(res.stdout, "");
      assert.match(res.stderr, /"frontend" is not implemented yet/i);
    }
    assert.deepEqual(await fs.readdir(frontendTemp), []);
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

  // Backend-specific flags are rejected cleanly on create frontend.
  for (const args of [
    ["create", "frontend", "--architecture", "modular"],
    ["create", "frontend", "--language", "typescript"],
    ["create", "frontend", "--orm", "prisma"],
    ["create", "frontend", "--prisma-version", "8"],
    ["create", "frontend", "--database", "postgresql"],
  ]) {
    const res = await runCliProcess(args);
    assert.equal(res.exitCode, 1);
    assert.equal(res.stdout, "");
    assert.match(res.stderr, /not supported for "frontend" yet/);
  }

  for (const args of [
    ["create", "backend", "my-api", "--architecture", "invalid", "--yes"],
    ["create", "backend", "my-api", "--architecture"],
    ["create", "backend", "my-api", "--orm", "prisma", "--yes"],
    ["create", "backend", "my-api", "--language", "typescript", "--yes"],
    ["create", "backend", "my-api", "--language", "typescript", "--orm", "mongoose", "--yes"],
    ["create", "backend", "my-api", "--prisma-version", "8", "--yes"],
    ["create", "backend", "my-api", "--orm", "prisma", "--prisma-version", "9", "--yes"],
    ["create", "backend", "my-api", "--orm", "prisma", "--prisma-version", "7", "--database", "mongodb", "--yes"],
  ]) {
    const res = await runCliProcess(args);
    assert.equal(res.exitCode, 1);
    assert.equal(res.stdout, "");
    assert.match(res.stderr, /Error:/);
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

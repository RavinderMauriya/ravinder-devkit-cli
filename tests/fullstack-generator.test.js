import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { PassThrough } from "node:stream";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { handleCreateCommand } from "../src/commands/create.js";
import { compatibility } from "../src/config/compatibility.js";
import { generateBackendProject } from "../src/generators/backend.generator.js";
import { generateFrontendProject } from "../src/generators/frontend.generator.js";
import { generateFullstackProject } from "../src/generators/fullstack.generator.js";
import { promptFullstackOptions } from "../src/prompts/fullstack.prompts.js";
import { CliError } from "../src/utils/errors.js";
import { createLogger } from "../src/utils/logger.js";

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

function createCaptureStreams() {
  let out = "";
  let err = "";
  const stdout = {
    write(chunk) {
      out += String(chunk);
      return true;
    },
  };
  const stderr = {
    write(chunk) {
      err += String(chunk);
      return true;
    },
  };
  return {
    stdout,
    stderr,
    logger: createLogger({ stdout, stderr }),
    getStdout: () => out,
    getStderr: () => err,
  };
}

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, "utf8"));
}

test("generateFullstackProject generates default MVC JS client + MVC JS Mongoose server with CORS and Axios", async () => {
  const tempDir = await createTestRunDir("rdk-fs-default-");
  try {
    const result = await generateFullstackProject({
      projectName: "demo-app",
      cwd: tempDir,
    });

    assert.equal(result.projectName, "demo-app");
    assert.equal(result.targetDir, path.join(tempDir, "demo-app"));
    assert.equal(result.frontend.architecture, "mvc");
    assert.equal(result.frontend.language, "javascript");
    assert.equal(result.frontend.axios, true);
    assert.equal(result.backend.architecture, "mvc");
    assert.equal(result.backend.language, "javascript");
    assert.equal(result.backend.orm, "mongoose");
    assert.equal(result.backend.database, "mongodb");
    assert.equal(result.backend.cors, true);

    const rootPkg = await readJson(path.join(result.targetDir, "package.json"));
    assert.equal(rootPkg.name, "demo-app");
    assert.equal(rootPkg.private, true);
    assert.deepEqual(rootPkg.scripts, {
      dev: "npm --prefix server run dev && npm --prefix client run dev",
      client: "npm --prefix client run dev",
      server: "npm --prefix server run dev",
      "install:client": "npm --prefix client install",
      "install:server": "npm --prefix server install",
      "install:all": "npm --prefix server install && npm --prefix client install",
      build: "npm --prefix client run build",
    });
    assert.equal(rootPkg.workspaces, undefined);
    assert.equal(rootPkg.dependencies, undefined);
    assert.equal(rootPkg.devDependencies, undefined);

    const rootGitignore = await fs.readFile(path.join(result.targetDir, ".gitignore"), "utf8");
    assert.match(rootGitignore, /node_modules\//);

    const rootReadme = await fs.readFile(path.join(result.targetDir, "README.md"), "utf8");
    assert.match(rootReadme, /demo-app-client/);
    assert.match(rootReadme, /demo-app-server/);
    assert.match(rootReadme, /CORS_ORIGIN=http:\/\/localhost:5173/);
    assert.match(rootReadme, /VITE_API_BASE_URL=http:\/\/localhost:5000\/api/);
    assert.match(rootReadme, /Ensure local MongoDB is running/);

    const clientPkg = await readJson(path.join(result.targetDir, "client", "package.json"));
    assert.equal(clientPkg.name, "demo-app-client");
    assert.ok(clientPkg.dependencies.react);
    assert.ok(clientPkg.dependencies.axios);

    const clientEnv = await fs.readFile(path.join(result.targetDir, "client", ".env"), "utf8");
    assert.match(clientEnv, /^VITE_API_BASE_URL=http:\/\/localhost:5000\/api$/m);
    const clientEnvExample = await fs.readFile(
      path.join(result.targetDir, "client", ".env.example"),
      "utf8"
    );
    assert.match(clientEnvExample, /^VITE_API_BASE_URL=http:\/\/localhost:5000\/api$/m);

    const clientApi = await fs.readFile(
      path.join(result.targetDir, "client", "src", "services", "api.js"),
      "utf8"
    );
    assert.match(clientApi, /VITE_API_BASE_URL/);

    const serverPkg = await readJson(path.join(result.targetDir, "server", "package.json"));
    assert.equal(serverPkg.name, "demo-app-server");
    assert.equal(serverPkg.dependencies.cors, compatibility.packages.cors.version);
    assert.equal(serverPkg.devDependencies?.["@types/cors"], undefined);

    const serverEnv = await fs.readFile(path.join(result.targetDir, "server", ".env"), "utf8");
    assert.match(serverEnv, /^CORS_ORIGIN=http:\/\/localhost:5173$/m);
    assert.match(serverEnv, /^MONGODB_URI=/m);

    const serverIndex = await fs.readFile(
      path.join(result.targetDir, "server", "src", "index.js"),
      "utf8"
    );
    assert.match(serverIndex, /import cors from "cors";/);
    assert.match(serverIndex, /app\.use\(\s*cors\(/);
    assert.ok(serverIndex.indexOf("app.use(cors(") !== -1 || /app\.use\(\s*cors\(/.test(serverIndex));
    assert.ok(
      serverIndex.search(/app\.use\(\s*cors\(/) < serverIndex.indexOf("app.use(express.json())")
    );
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("generateFullstackProject supports independent architectures, languages, overlays, and shorthand overrides", async () => {
  const tempDir = await createTestRunDir("rdk-fs-matrix-");
  try {
    // 1. Modular TS client (Tailwind + Redux + Router + Axios) + MVC JS Mongoose server
    const modTsClientMvcJsServer = await generateFullstackProject({
      projectName: "alpha-stack",
      architecture: "mvc",
      frontendArchitecture: "modular",
      language: "javascript",
      frontendLanguage: "typescript",
      styling: "tailwind",
      state: "redux",
      router: true,
      cwd: tempDir,
    });

    const alphaRootPkg = await readJson(
      path.join(modTsClientMvcJsServer.targetDir, "package.json")
    );
    assert.equal(alphaRootPkg.scripts["typecheck:client"], "npm --prefix client run typecheck");
    assert.equal(alphaRootPkg.scripts.build, "npm --prefix client run build");

    const alphaClientPkg = await readJson(
      path.join(modTsClientMvcJsServer.targetDir, "client", "package.json")
    );
    assert.equal(alphaClientPkg.name, "alpha-stack-client");
    assert.ok(alphaClientPkg.dependencies["react-router-dom"]);
    assert.ok(alphaClientPkg.dependencies.axios);
    assert.ok(alphaClientPkg.dependencies["@reduxjs/toolkit"]);
    assert.ok(alphaClientPkg.dependencies["react-redux"]);
    assert.ok(alphaClientPkg.devDependencies.tailwindcss);
    assert.ok(alphaClientPkg.devDependencies["@tailwindcss/vite"]);
    await fs.stat(
      path.join(modTsClientMvcJsServer.targetDir, "client", "src", "shared", "store.ts")
    );
    await fs.stat(
      path.join(modTsClientMvcJsServer.targetDir, "client", "src", "modules", "about", "About.tsx")
    );

    const alphaServerPkg = await readJson(
      path.join(modTsClientMvcJsServer.targetDir, "server", "package.json")
    );
    assert.equal(alphaServerPkg.name, "alpha-stack-server");
    assert.ok(alphaServerPkg.dependencies.mongoose);
    assert.equal(alphaServerPkg.dependencies.cors, compatibility.packages.cors.version);
    assert.equal(alphaServerPkg.devDependencies?.["@types/cors"], undefined);
    await fs.stat(
      path.join(modTsClientMvcJsServer.targetDir, "server", "src", "routes", "user.routes.js")
    );

    const alphaReadme = await fs.readFile(
      path.join(modTsClientMvcJsServer.targetDir, "README.md"),
      "utf8"
    );
    assert.match(alphaReadme, /3\. Prepare the database:/);
    assert.match(alphaReadme, /4\. Run development servers/);
    assert.match(alphaReadme, /npm run typecheck:client/);
    assert.equal(alphaReadme.match(/^3\./gm)?.length, 1);

    // 2. MVC JS client + Modular TS Prisma 8 server
    const mvcJsClientModTsPrisma8 = await generateFullstackProject({
      projectName: "beta-stack",
      frontendArchitecture: "mvc",
      backendArchitecture: "modular",
      frontendLanguage: "javascript",
      backendLanguage: "typescript",
      orm: "prisma",
      prismaVersion: "8",
      cwd: tempDir,
    });

    const betaRootPkg = await readJson(
      path.join(mvcJsClientModTsPrisma8.targetDir, "package.json")
    );
    assert.equal(betaRootPkg.scripts["typecheck:client"], undefined);
    assert.equal(
      betaRootPkg.scripts.build,
      "npm --prefix server run build && npm --prefix client run build"
    );

    const betaServerPkg = await readJson(
      path.join(mvcJsClientModTsPrisma8.targetDir, "server", "package.json")
    );
    assert.equal(betaServerPkg.dependencies.cors, compatibility.packages.cors.version);
    assert.equal(betaServerPkg.devDependencies["@types/cors"], compatibility.packages.typesCors.version);
    assert.ok(betaServerPkg.dependencies["@prisma/orm-postgres"]);
    await fs.stat(
      path.join(
        mvcJsClientModTsPrisma8.targetDir,
        "server",
        "src",
        "modules",
        "user",
        "user.routes.ts"
      )
    );
    const betaReadme = await fs.readFile(
      path.join(mvcJsClientModTsPrisma8.targetDir, "README.md"),
      "utf8"
    );
    assert.match(betaReadme, /npm --prefix server run db:init/);
    assert.match(betaReadme, /3\. Prepare the database:/);
    assert.match(betaReadme, /4\. Run development servers/);
    assert.equal(betaReadme.match(/^3\./gm)?.length, 1);
    assert.doesNotMatch(betaReadme, /npm run typecheck:client/);

    // 3. Modular JS client + Modular TS Prisma 7 server
    const modJsClientModTsPrisma7 = await generateFullstackProject({
      projectName: "gamma-stack",
      architecture: "modular",
      frontendLanguage: "javascript",
      backendLanguage: "typescript",
      prismaVersion: "7",
      cwd: tempDir,
    });

    const gammaReadme = await fs.readFile(
      path.join(modJsClientModTsPrisma7.targetDir, "README.md"),
      "utf8"
    );
    assert.match(gammaReadme, /npm --prefix server run db:migrate/);
    const gammaServerEnv = await fs.readFile(
      path.join(modJsClientModTsPrisma7.targetDir, "server", ".env"),
      "utf8"
    );
    assert.match(gammaServerEnv, /^CORS_ORIGIN=http:\/\/localhost:5173$/m);
    assert.match(gammaServerEnv, /^DATABASE_URL=/m);
    // 4. Modular JS + Modular TS Mongoose server + MVC JS + MVC TS Mongoose server + --no-axios
    const modTsMongo = await generateFullstackProject({
      projectName: "delta-mongo-ts",
      architecture: "modular",
      frontendLanguage: "typescript",
      backendLanguage: "typescript",
      orm: "mongoose",
      styling: "tailwind",
      state: "redux",
      router: true,
      cwd: tempDir,
    });
    const deltaRootPkg = await readJson(path.join(modTsMongo.targetDir, "package.json"));
    assert.equal(deltaRootPkg.scripts["typecheck:client"], "npm --prefix client run typecheck");
    assert.equal(
      deltaRootPkg.scripts.build,
      "npm --prefix server run build && npm --prefix client run build"
    );
    const deltaServerPkg = await readJson(
      path.join(modTsMongo.targetDir, "server", "package.json")
    );
    assert.equal(deltaServerPkg.name, "delta-mongo-ts-server");
    assert.equal(deltaServerPkg.main, "dist/index.js");
    assert.equal(deltaServerPkg.dependencies.mongoose, compatibility.packages.mongoose.version);
    assert.equal(deltaServerPkg.dependencies.cors, compatibility.packages.cors.version);
    assert.equal(deltaServerPkg.devDependencies["@types/cors"], compatibility.packages.typesCors.version);
    assert.equal(Object.hasOwn(deltaServerPkg.devDependencies, "@types/mongoose"), false);
    const deltaServerIndex = await fs.readFile(
      path.join(modTsMongo.targetDir, "server", "src", "index.ts"),
      "utf8"
    );
    assert.match(deltaServerIndex, /^import cors from "cors";/m);
    assert.match(
      deltaServerIndex,
      /^\s{2}app\.use\(cors\(\{ origin: process\.env\.CORS_ORIGIN\?\.trim\(\) \|\| "http:\/\/localhost:5173" \}\)\);/m
    );
    assert.ok(deltaServerIndex.indexOf("app.use(cors(") < deltaServerIndex.indexOf("app.use(express.json())"));
    const deltaServerEnv = await fs.readFile(
      path.join(modTsMongo.targetDir, "server", ".env"),
      "utf8"
    );
    assert.match(deltaServerEnv, /^CORS_ORIGIN=http:\/\/localhost:5173$/m);
    assert.match(deltaServerEnv, /^MONGODB_URI=/m);
    const deltaReadme = await fs.readFile(
      path.join(modTsMongo.targetDir, "README.md"),
      "utf8"
    );
    assert.match(deltaReadme, /Server: MODULAR \/ typescript \/ Mongoose \/ mongodb \/ cors/);
    assert.match(deltaReadme, /Ensure local MongoDB is running/);
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("generateFullstackProject omits Axios client artifacts when axios is false while preserving CORS on server", async () => {
  const tempDir = await createTestRunDir("rdk-fs-no-axios-");
  try {
    const result = await generateFullstackProject({
      projectName: "no-axios-fs",
      axios: false,
      cwd: tempDir,
    });

    const clientPkg = await readJson(path.join(result.targetDir, "client", "package.json"));
    assert.equal(clientPkg.dependencies.axios, undefined);

    await assert.rejects(() => fs.stat(path.join(result.targetDir, "client", ".env")));
    await assert.rejects(() => fs.stat(path.join(result.targetDir, "client", ".env.example")));
    await assert.rejects(() =>
      fs.stat(path.join(result.targetDir, "client", "src", "services", "api.js"))
    );

    const serverPkg = await readJson(path.join(result.targetDir, "server", "package.json"));
    assert.equal(serverPkg.dependencies.cors, compatibility.packages.cors.version);

    const rootReadme = await fs.readFile(path.join(result.targetDir, "README.md"), "utf8");
    assert.match(rootReadme, /--no-axios/);

    const tsMongoNoAxios = await generateFullstackProject({
      projectName: "ts-mongo-no-axios",
      backendLanguage: "typescript",
      orm: "mongoose",
      axios: false,
      cwd: tempDir,
    });
    const tsClientPkg = await readJson(
      path.join(tsMongoNoAxios.targetDir, "client", "package.json")
    );
    assert.equal(tsClientPkg.dependencies.axios, undefined);
    await assert.rejects(() => fs.stat(path.join(tsMongoNoAxios.targetDir, "client", ".env")));
    const tsServerPkg = await readJson(
      path.join(tsMongoNoAxios.targetDir, "server", "package.json")
    );
    assert.equal(tsServerPkg.dependencies.mongoose, compatibility.packages.mongoose.version);
    assert.equal(tsServerPkg.dependencies.cors, compatibility.packages.cors.version);
    assert.equal(tsServerPkg.devDependencies["@types/cors"], compatibility.packages.typesCors.version);
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("promptFullstackOptions supports defaults, TypeScript Prisma and Mongoose flows, partial flags, and cancellation", async () => {
  const tempDir = await createTestRunDir("rdk-fs-prompts-");
  try {
    // 1. Accept all defaults by sending blank lines
    const defaultStreams = createCaptureStreams();
    const defaultSelection = await promptFullstackOptions({
      cwd: tempDir,
      stdin: createMockInputStream(["", "", "", "", "", "", "", "", "", "", "", "", ""]),
      stdout: defaultStreams.stdout,
    });
    assert.equal(defaultSelection.confirmed, true);
    assert.equal(defaultSelection.projectName, "my-fullstack");
    assert.equal(defaultSelection.frontend.architecture, "mvc");
    assert.equal(defaultSelection.frontend.language, "javascript");
    assert.equal(defaultSelection.frontend.styling, "plain");
    assert.equal(defaultSelection.frontend.state, "none");
    assert.equal(defaultSelection.frontend.router, false);
    assert.equal(defaultSelection.frontend.axios, true);
    assert.equal(defaultSelection.backend.architecture, "mvc");
    assert.equal(defaultSelection.backend.language, "javascript");
    assert.equal(defaultSelection.backend.orm, "mongoose");
    assert.equal(defaultSelection.backend.database, "mongodb");

    // 2. Full interactive selections with TS backend (Prisma 8) + Tailwind + Redux + Router + no Axios
    const tsStreams = createCaptureStreams();
    const tsSelection = await promptFullstackOptions({
      cwd: tempDir,
      stdin: createMockInputStream([
        "custom-fs", // project name
        "2", // frontend modular
        "2", // frontend typescript
        "2", // tailwind
        "2", // redux
        "y", // router
        "n", // axios
        "2", // backend modular
        "2", // backend typescript
        "1", // orm prisma only
        "2", // prisma 8
        "1", // postgresql
        "y", // confirm
      ]),
      stdout: tsStreams.stdout,
    });
    assert.equal(tsSelection.confirmed, true);
    assert.equal(tsSelection.projectName, "custom-fs");
    assert.equal(tsSelection.frontend.architecture, "modular");
    assert.equal(tsSelection.frontend.language, "typescript");
    assert.equal(tsSelection.frontend.styling, "tailwind");
    assert.equal(tsSelection.frontend.state, "redux");
    assert.equal(tsSelection.frontend.router, true);
    assert.equal(tsSelection.frontend.axios, false);
    assert.equal(tsSelection.backend.architecture, "modular");
    assert.equal(tsSelection.backend.language, "typescript");
    assert.equal(tsSelection.backend.orm, "prisma");
    assert.equal(tsSelection.backend.prismaVersion, "8");
    assert.equal(tsSelection.backend.database, "postgresql");
    assert.match(
      tsStreams.getStdout(),
      /1\) Prisma \(PostgreSQL\)\r?\n\s+2\) Mongoose \(MongoDB\)/
    );
    assert.doesNotMatch(
      tsStreams.getStdout(),
      /TypeScript currently supports Prisma only/
    );

    // 2b. Full interactive selections with TS backend + Mongoose (default option 1 stays Prisma if Enter pressed)
    const tsMongoStreams = createCaptureStreams();
    const tsMongoSelection = await promptFullstackOptions({
      cwd: tempDir,
      stdin: createMockInputStream([
        "ts-mongo-fs", // project name
        "1", // frontend mvc
        "2", // frontend typescript
        "1", // plain
        "1", // none
        "n", // router
        "y", // axios
        "2", // backend modular
        "2", // backend typescript
        "2", // orm mongoose
        "1", // mongodb
        "y", // confirm
      ]),
      stdout: tsMongoStreams.stdout,
    });
    assert.equal(tsMongoSelection.confirmed, true);
    assert.equal(tsMongoSelection.projectName, "ts-mongo-fs");
    assert.equal(tsMongoSelection.backend.architecture, "modular");
    assert.equal(tsMongoSelection.backend.language, "typescript");
    assert.equal(tsMongoSelection.backend.orm, "mongoose");
    assert.equal(tsMongoSelection.backend.prismaVersion, null);
    assert.equal(tsMongoSelection.backend.database, "mongodb");
    assert.doesNotMatch(tsMongoStreams.getStdout(), /Select Prisma version:/);
    assert.match(tsMongoStreams.getStdout(), /MODULAR \/ typescript \/ Mongoose \/ mongodb/);

    // 2c. Preselected Mongoose ORM still allows selecting TypeScript backend interactively
    const preMongoStreams = createCaptureStreams();
    const preMongoSelection = await promptFullstackOptions({
      initialProjectName: "pre-mongo-fs",
      initialOrm: "mongoose",
      cwd: tempDir,
      stdin: createMockInputStream([
        "1", // frontend mvc
        "1", // frontend js
        "1", // plain
        "1", // none
        "n", // router
        "y", // axios
        "1", // backend mvc
        "2", // backend typescript
        "1", // mongodb
        "y", // confirm
      ]),
      stdout: preMongoStreams.stdout,
    });
    assert.equal(preMongoSelection.confirmed, true);
    assert.equal(preMongoSelection.backend.language, "typescript");
    assert.equal(preMongoSelection.backend.orm, "mongoose");
    assert.match(preMongoStreams.getStdout(), /2\) TypeScript \(ESM \/ NodeNext\)/);

    // 2d. Missing explicit ORM when --backend-language typescript and --database mongodb fails pre-validation
    await assert.rejects(
      () =>
        promptFullstackOptions({
          initialProjectName: "missing-orm-fs",
          initialBackendLanguage: "typescript",
          initialDatabase: "mongodb",
          cwd: tempDir,
          stdin: createMockInputStream([]),
          stdout: createCaptureStreams().stdout,
        }),
      (err) => err instanceof CliError && /explicit ORM selection/.test(err.message)
    );

    // 3. Partial flags skip prompts and 'n' cancels confirmation
    const partialStreams = createCaptureStreams();
    const cancelledSelection = await promptFullstackOptions({
      initialProjectName: "flagged-fs",
      initialArchitecture: "modular",
      initialLanguage: "javascript",
      initialStyling: "tailwind",
      initialState: "none",
      initialRouter: false,
      initialAxios: true,
      initialOrm: "mongoose",
      initialDatabase: "mongodb",
      cwd: tempDir,
      stdin: createMockInputStream(["n"]),
      stdout: partialStreams.stdout,
    });
    assert.equal(cancelledSelection.confirmed, false);
    assert.equal(cancelledSelection.projectName, "flagged-fs");
    assert.doesNotMatch(partialStreams.getStdout(), /Select frontend architecture/);
    assert.doesNotMatch(partialStreams.getStdout(), /Select backend ORM/);

    // 4. Programmatic mixed-case initialDatabase normalizes before building prompt choices
    const mixedCaseStreams = createCaptureStreams();
    const mixedCaseSelection = await promptFullstackOptions({
      initialProjectName: "mixed-db-fs",
      initialDatabase: "PostgreSQL",
      cwd: tempDir,
      stdin: createMockInputStream(["", "", "", "", "", "", "", "", "", "", ""]),
      stdout: mixedCaseStreams.stdout,
    });
    assert.equal(mixedCaseSelection.confirmed, true);
    assert.equal(mixedCaseSelection.backend.orm, "prisma");
    assert.equal(mixedCaseSelection.backend.database, "postgresql");
    assert.doesNotMatch(mixedCaseStreams.getStdout(), /Mongoose/);
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("generateFullstackProject stages atomically and rolls back completely if server generation fails", async () => {
  const tempDir = await createTestRunDir("rdk-fs-atomic-");
  try {
    // 1. Fresh non-existent destination must not be left behind after rename/commit failure
    await assert.rejects(
      () =>
        generateFullstackProject({
          projectName: "atomic-fail",
          cwd: tempDir,
          _testHooks: {
            async afterStage({ stagingDir }) {
              await fs.stat(path.join(stagingDir, "client", "package.json"));
              await fs.stat(path.join(stagingDir, "server", "package.json"));
            },
            async renameImpl() {
              throw new Error("Simulated rename failure");
            },
          },
        }),
      /Simulated rename failure/
    );

    const leftoverEntries = await fs.readdir(tempDir);
    assert.deepEqual(leftoverEntries, []);

    // 2. Pre-existing empty target directory must remain intact and empty after copy failure
    const emptyExistingDir = path.join(tempDir, "existing-empty");
    await fs.mkdir(emptyExistingDir);
    let sawClientCopy = false;

    await assert.rejects(
      () =>
        generateFullstackProject({
          projectName: "existing-empty",
          cwd: tempDir,
          _testHooks: {
            async copyFileImpl(sourcePath, targetPath, flags) {
              if (targetPath.includes(`${path.sep}client${path.sep}`)) {
                sawClientCopy = true;
              }
              if (targetPath.includes(`${path.sep}server${path.sep}`)) {
                throw new Error("Simulated copy failure inside existing dir");
              }
              await fs.copyFile(sourcePath, targetPath, flags);
            },
          },
        }),
      /Simulated copy failure inside existing dir/
    );

    assert.equal(sawClientCopy, true);
    assert.deepEqual(await fs.readdir(emptyExistingDir), []);
    assert.deepEqual(await fs.readdir(tempDir), ["existing-empty"]);
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("handleCreateCommand installs fullstack server then client and prints separate recovery instructions on failure", async () => {
  const tempDir = await createTestRunDir("rdk-fs-install-");
  try {
    // 1. Successful sequential installation: server then client (never root)
    const installedOrder = [];
    const okStreams = createCaptureStreams();
    const okCode = await handleCreateCommand(["fullstack", "seq-ok"], {
      flags: { yes: true },
      cwd: tempDir,
      logger: okStreams.logger,
      async installRunner(dir) {
        installedOrder.push(dir);
      },
    });
    assert.equal(okCode, 0);
    assert.deepEqual(installedOrder, [
      path.join(tempDir, "seq-ok", "server"),
      path.join(tempDir, "seq-ok", "client"),
    ]);
    assert.match(okStreams.getStdout(), /Installing server dependencies/);
    assert.match(okStreams.getStdout(), /Installing client dependencies/);
    assert.match(okStreams.getStdout(), /npm run server/);
    assert.match(okStreams.getStdout(), /npm run client/);

    // 2. Server failure aborts before client install and preserves generated files
    const serverFailCalls = [];
    const serverFailStreams = createCaptureStreams();
    const serverFailCode = await handleCreateCommand(["fullstack", "seq-server-fail"], {
      flags: { yes: true },
      cwd: tempDir,
      logger: serverFailStreams.logger,
      async installRunner(dir) {
        serverFailCalls.push(dir);
        throw new Error("npm ERR! server registry down");
      },
    });
    assert.equal(serverFailCode, 1);
    assert.deepEqual(serverFailCalls, [
      path.join(tempDir, "seq-server-fail", "server"),
    ]);
    await fs.stat(path.join(tempDir, "seq-server-fail", "package.json"));
    await fs.stat(path.join(tempDir, "seq-server-fail", "client", "package.json"));
    await fs.stat(path.join(tempDir, "seq-server-fail", "server", "package.json"));
    assert.match(serverFailStreams.getStderr(), /seq-server-fail[\\/]+server/);
    assert.match(serverFailStreams.getStderr(), /npm --prefix server install/);
    assert.match(serverFailStreams.getStderr(), /npm --prefix client install/);

    // 3. Client failure preserves server install status and prints separate recovery instructions
    const clientFailCalls = [];
    const clientFailStreams = createCaptureStreams();
    const clientFailCode = await handleCreateCommand(["fullstack", "seq-client-fail"], {
      flags: { yes: true },
      cwd: tempDir,
      logger: clientFailStreams.logger,
      async installRunner(dir) {
        clientFailCalls.push(dir);
        if (dir.endsWith(`${path.sep}client`)) {
          throw new Error("npm ERR! client network timeout");
        }
      },
    });
    assert.equal(clientFailCode, 1);
    assert.deepEqual(clientFailCalls, [
      path.join(tempDir, "seq-client-fail", "server"),
      path.join(tempDir, "seq-client-fail", "client"),
    ]);
    assert.match(clientFailStreams.getStderr(), /Server dependencies succeeded/);
    assert.match(clientFailStreams.getStderr(), /seq-client-fail[\\/]+client/);
    assert.match(clientFailStreams.getStderr(), /npm --prefix client install/);
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

test("standalone frontend and backend generators remain unaffected by fullstack additions", async () => {
  const tempDir = await createTestRunDir("rdk-fs-standalone-");
  try {
    const standaloneClient = await generateFrontendProject({
      projectName: "solo-client",
      cwd: tempDir,
    });
    const soloClientPkg = await readJson(path.join(standaloneClient.targetDir, "package.json"));
    assert.equal(soloClientPkg.name, "solo-client");
    assert.equal(soloClientPkg.dependencies.axios, undefined);

    const standaloneServer = await generateBackendProject({
      projectName: "solo-server",
      cwd: tempDir,
    });
    const soloServerPkg = await readJson(path.join(standaloneServer.targetDir, "package.json"));
    assert.equal(soloServerPkg.name, "solo-server");
    assert.equal(soloServerPkg.dependencies.cors, undefined);
    const soloServerEnv = await fs.readFile(path.join(standaloneServer.targetDir, ".env"), "utf8");
    assert.doesNotMatch(soloServerEnv, /CORS_ORIGIN=/);
  } finally {
    await cleanupTestRunDir(tempDir);
  }
});

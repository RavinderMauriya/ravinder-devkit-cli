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
import { getBackendTemplateConfig } from "../src/config/package-options.js";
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

const PRISMA7_MVC_JS_FILES = [
  ".env",
  ".env.example",
  ".gitignore",
  "package.json",
  "prisma.config.mjs",
  "prisma/schema.prisma",
  "README.md",
  "src/config/database.js",
  "src/controllers/health.controller.js",
  "src/controllers/user.controller.js",
  "src/index.js",
  "src/middlewares/logger.js",
  "src/routes/health.routes.js",
  "src/routes/index.js",
  "src/routes/user.routes.js",
  "src/services/health.service.js",
  "src/services/user.service.js",
  "src/utils/AppError.js",
  "src/utils/asyncHandler.js",
].sort();

const PRISMA7_MVC_TS_FILES = [
  ".env",
  ".env.example",
  ".gitignore",
  "package.json",
  "prisma.config.ts",
  "prisma/schema.prisma",
  "README.md",
  "src/config/database.ts",
  "src/controllers/health.controller.ts",
  "src/controllers/user.controller.ts",
  "src/index.ts",
  "src/middlewares/logger.ts",
  "src/routes/health.routes.ts",
  "src/routes/index.ts",
  "src/routes/user.routes.ts",
  "src/services/health.service.ts",
  "src/services/user.service.ts",
  "src/utils/AppError.ts",
  "src/utils/asyncHandler.ts",
  "tsconfig.json",
].sort();

const PRISMA7_MODULAR_JS_FILES = [
  ".env",
  ".env.example",
  ".gitignore",
  "package.json",
  "prisma.config.mjs",
  "prisma/schema.prisma",
  "README.md",
  "src/config/database.js",
  "src/index.js",
  "src/middlewares/logger.js",
  "src/modules/user/user.controller.js",
  "src/modules/user/user.routes.js",
  "src/modules/user/user.service.js",
  "src/utils/asyncHandler.js",
].sort();

const PRISMA7_MODULAR_TS_FILES = [
  ".env",
  ".env.example",
  ".gitignore",
  "package.json",
  "prisma.config.ts",
  "prisma/schema.prisma",
  "README.md",
  "src/config/database.ts",
  "src/index.ts",
  "src/middlewares/logger.ts",
  "src/modules/user/user.controller.ts",
  "src/modules/user/user.routes.ts",
  "src/modules/user/user.service.ts",
  "src/utils/asyncHandler.ts",
  "tsconfig.json",
].sort();

const PRISMA8_MVC_JS_FILES = [
  ".env",
  ".env.example",
  ".gitignore",
  "package.json",
  "prisma.config.ts",
  "README.md",
  "src/config/database.js",
  "src/controllers/health.controller.js",
  "src/controllers/user.controller.js",
  "src/index.js",
  "src/middlewares/logger.js",
  "src/prisma/contract.d.ts",
  "src/prisma/contract.json",
  "src/prisma/contract.prisma",
  "src/prisma/db.js",
  "src/routes/health.routes.js",
  "src/routes/index.js",
  "src/routes/user.routes.js",
  "src/services/health.service.js",
  "src/services/user.service.js",
  "src/utils/AppError.js",
  "src/utils/asyncHandler.js",
].sort();

const PRISMA8_MVC_TS_FILES = [
  ".env",
  ".env.example",
  ".gitignore",
  "package.json",
  "prisma.config.ts",
  "README.md",
  "src/config/database.ts",
  "src/controllers/health.controller.ts",
  "src/controllers/user.controller.ts",
  "src/index.ts",
  "src/middlewares/logger.ts",
  "src/prisma/contract.d.ts",
  "src/prisma/contract.json",
  "src/prisma/contract.prisma",
  "src/prisma/db.ts",
  "src/routes/health.routes.ts",
  "src/routes/index.ts",
  "src/routes/user.routes.ts",
  "src/services/health.service.ts",
  "src/services/user.service.ts",
  "src/utils/AppError.ts",
  "src/utils/asyncHandler.ts",
  "tsconfig.json",
].sort();

const PRISMA8_MODULAR_JS_FILES = [
  ".env",
  ".env.example",
  ".gitignore",
  "package.json",
  "prisma.config.ts",
  "README.md",
  "src/config/database.js",
  "src/index.js",
  "src/middlewares/logger.js",
  "src/modules/user/user.controller.js",
  "src/modules/user/user.routes.js",
  "src/modules/user/user.service.js",
  "src/prisma/contract.d.ts",
  "src/prisma/contract.json",
  "src/prisma/contract.prisma",
  "src/prisma/db.js",
  "src/utils/asyncHandler.js",
].sort();

const PRISMA8_MODULAR_TS_FILES = [
  ".env",
  ".env.example",
  ".gitignore",
  "package.json",
  "prisma.config.ts",
  "README.md",
  "src/config/database.ts",
  "src/index.ts",
  "src/middlewares/logger.ts",
  "src/modules/user/user.controller.ts",
  "src/modules/user/user.routes.ts",
  "src/modules/user/user.service.ts",
  "src/prisma/contract.d.ts",
  "src/prisma/contract.json",
  "src/prisma/contract.prisma",
  "src/prisma/db.ts",
  "src/utils/asyncHandler.ts",
  "tsconfig.json",
].sort();

function assertCommonEnvAndGitignore(projectDir, { expectDist = false, expectGenerated = false }) {
  return Promise.all([
    fs.readFile(path.join(projectDir, ".env"), "utf8"),
    fs.readFile(path.join(projectDir, ".env.example"), "utf8"),
    fs.readFile(path.join(projectDir, ".gitignore"), "utf8"),
  ]).then(([envContent, envExampleContent, gitignore]) => {
    const expectedEnv = [
      "PORT=5000",
      "NODE_ENV=development",
      "DATABASE_URL=postgresql://postgres:postgres@localhost:5432/rdk",
      "",
    ].join("\n");
    assert.equal(envContent.replace(/\r\n/g, "\n"), expectedEnv);
    assert.equal(envExampleContent.replace(/\r\n/g, "\n"), expectedEnv);
    assert.doesNotMatch(envContent, /MONGODB_URI/);

    const lines = gitignore
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    assert.ok(lines.includes(".env"));
    const wildcardIdx = lines.indexOf(".env.*");
    const allowExampleIdx = lines.indexOf("!.env.example");
    assert.ok(wildcardIdx !== -1 && allowExampleIdx > wildcardIdx);
    if (expectDist) {
      assert.ok(lines.includes("dist/"));
    }
    if (expectGenerated) {
      assert.ok(lines.includes("src/generated/"));
    }
  });
}

async function assertTypeScriptProjectStructure(projectDir) {
  const tsconfig = JSON.parse(
    await fs.readFile(path.join(projectDir, "tsconfig.json"), "utf8")
  );
  assert.equal(tsconfig.compilerOptions.module, "NodeNext");
  assert.equal(tsconfig.compilerOptions.moduleResolution, "NodeNext");
  assert.equal(tsconfig.compilerOptions.rootDir, "src");
  assert.equal(tsconfig.compilerOptions.outDir, "dist");
  assert.equal(tsconfig.compilerOptions.strict, true);
  assert.equal(tsconfig.compilerOptions.resolveJsonModule, true);
  assert.deepEqual(tsconfig.include, ["src/**/*.ts"]);

  async function checkRelativeImports(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await checkRelativeImports(fullPath);
      } else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".d.ts")) {
        const source = await fs.readFile(fullPath, "utf8");
        const importMatches = source.matchAll(/from\s+["'](\.[^"']+)["']/g);
        for (const match of importMatches) {
          assert.ok(
            match[1].endsWith(".js") || match[1].endsWith(".json"),
            `Expected NodeNext .js/.json specifier in ${fullPath}, got ${match[1]}`
          );
        }
      }
    }
  }

  await checkRelativeImports(path.join(projectDir, "src"));
}

test("generateBackendProject supports all four Prisma 7 combinations cleanly", async () => {
  const rootTemp = await createTestRunDir("rdk-prisma7-");
  try {
    const variants = [
      {
        projectName: "mvc-js-p7",
        architecture: "mvc",
        language: "javascript",
        expectedFiles: PRISMA7_MVC_JS_FILES,
        expectedSubdir: "backend/mvc/js-prisma7",
      },
      {
        projectName: "mvc-ts-p7",
        architecture: "mvc",
        language: "typescript",
        expectedFiles: PRISMA7_MVC_TS_FILES,
        expectedSubdir: "backend/mvc/ts-prisma7",
      },
      {
        projectName: "mod-js-p7",
        architecture: "modular",
        language: "javascript",
        expectedFiles: PRISMA7_MODULAR_JS_FILES,
        expectedSubdir: "backend/modular/js-prisma7",
      },
      {
        projectName: "mod-ts-p7",
        architecture: "modular",
        language: "typescript",
        expectedFiles: PRISMA7_MODULAR_TS_FILES,
        expectedSubdir: "backend/modular/ts-prisma7",
      },
    ];

    for (const variant of variants) {
      const result = await generateBackendProject({
        projectName: variant.projectName,
        architecture: variant.architecture,
        language: variant.language,
        orm: "prisma",
        prismaVersion: "7",
        database: "postgresql",
        cwd: rootTemp,
      });

      assert.equal(result.templateConfig.templateSubdir, variant.expectedSubdir);
      assert.deepEqual([...result.files].sort(), variant.expectedFiles);

      const pkg = JSON.parse(
        await fs.readFile(path.join(result.targetDir, "package.json"), "utf8")
      );
      assert.equal(pkg.name, variant.projectName);
      assert.equal(pkg.type, "module");
      assert.equal(pkg.engines.node, compatibility.node.backendPrisma7Minimum);
      assert.equal(pkg.dependencies["@prisma/client"], "7.10.1");
      assert.equal(pkg.dependencies["@prisma/adapter-pg"], "7.10.1");
      assert.equal(pkg.dependencies.pg, "8.23.1");
      assert.equal(pkg.devDependencies.prisma, "7.10.1");
      assert.equal(pkg.scripts.postinstall, "prisma generate");
      assert.equal(pkg.scripts["db:migrate"], "prisma migrate dev");
      assert.equal(pkg.scripts["db:generate"], "prisma generate");

      if (variant.language === "typescript") {
        assert.equal(pkg.main, "dist/index.js");
        assert.equal(pkg.scripts.build, "prisma generate && tsc");
        assert.equal(pkg.scripts.start, "node dist/index.js");
        assert.equal(pkg.devDependencies.typescript, compatibility.packages.typescript.version);
        await assertTypeScriptProjectStructure(result.targetDir);
      } else {
        assert.equal(pkg.main, "src/index.js");
        assert.equal(pkg.scripts.start, "node src/index.js");
      }

      const prismaConfigName =
        variant.language === "typescript" ? "prisma.config.ts" : "prisma.config.mjs";
      const prismaConfig = await fs.readFile(
        path.join(result.targetDir, prismaConfigName),
        "utf8"
      );
      assert.match(prismaConfig, /defineConfig/);
      assert.doesNotMatch(prismaConfig, /\benv\("DATABASE_URL"\)/);

      const schema = await fs.readFile(
        path.join(result.targetDir, "prisma/schema.prisma"),
        "utf8"
      );
      assert.match(schema, /provider\s*=\s*"postgresql"/);
      assert.match(schema, /output\s*=\s*"\.\.\/src\/generated\/prisma"/);
      if (variant.language === "typescript") {
        assert.match(schema, /provider\s*=\s*"prisma-client"/);
        assert.match(schema, /importFileExtension\s*=\s*"js"/);
      } else {
        assert.match(schema, /provider\s*=\s*"prisma-client-js"/);
      }

      const readme = await fs.readFile(
        path.join(result.targetDir, "README.md"),
        "utf8"
      );
      assert.match(readme, new RegExp(variant.projectName));
      assert.match(readme, /npm run db:migrate/);
      assert.match(readme, /DATABASE_URL/);
      assert.doesNotMatch(readme, /MONGODB_URI/);

      await assertCommonEnvAndGitignore(result.targetDir, {
        expectDist: variant.language === "typescript",
        expectGenerated: true,
      });

      const jsFiles = result.files.filter(
        (rel) => rel.endsWith(".js") || rel.endsWith(".mjs")
      );
      for (const rel of jsFiles) {
        await execFileAsync(process.execPath, [
          "--check",
          path.join(result.targetDir, ...rel.split("/")),
        ]);
      }
    }
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("generateBackendProject supports all four Prisma 8 combinations cleanly", async () => {
  const rootTemp = await createTestRunDir("rdk-prisma8-");
  try {
    const variants = [
      {
        projectName: "mvc-js-p8",
        architecture: "mvc",
        language: "javascript",
        expectedFiles: PRISMA8_MVC_JS_FILES,
        expectedSubdir: "backend/mvc/js-prisma8",
      },
      {
        projectName: "mvc-ts-p8",
        architecture: "mvc",
        language: "typescript",
        expectedFiles: PRISMA8_MVC_TS_FILES,
        expectedSubdir: "backend/mvc/ts-prisma8",
      },
      {
        projectName: "mod-js-p8",
        architecture: "modular",
        language: "javascript",
        expectedFiles: PRISMA8_MODULAR_JS_FILES,
        expectedSubdir: "backend/modular/js-prisma8",
      },
      {
        projectName: "mod-ts-p8",
        architecture: "modular",
        language: "typescript",
        expectedFiles: PRISMA8_MODULAR_TS_FILES,
        expectedSubdir: "backend/modular/ts-prisma8",
      },
    ];

    for (const variant of variants) {
      const result = await generateBackendProject({
        projectName: variant.projectName,
        architecture: variant.architecture,
        language: variant.language,
        orm: "prisma",
        prismaVersion: "8",
        database: "postgresql",
        cwd: rootTemp,
      });

      assert.equal(result.templateConfig.templateSubdir, variant.expectedSubdir);
      assert.deepEqual([...result.files].sort(), variant.expectedFiles);

      const pkg = JSON.parse(
        await fs.readFile(path.join(result.targetDir, "package.json"), "utf8")
      );
      assert.equal(pkg.name, variant.projectName);
      assert.equal(pkg.type, "module");
      assert.equal(pkg.engines.node, compatibility.node.backendPrisma8Minimum);
      assert.equal(pkg.dependencies["@prisma/orm-postgres"], "8.0.1");
      assert.equal(pkg.dependencies["@prisma/orm-framework"], "8.0.1");
      assert.equal(pkg.dependencies["@prisma/orm-family-sql"], "8.0.1");
      assert.equal(pkg.dependencies["@prisma/orm-target-postgres"], "8.0.1");
      assert.equal(pkg.dependencies["@prisma/orm-toolchain"], "8.0.1");
      assert.equal(pkg.dependencies.pg, "8.23.1");
      assert.equal(pkg.dependencies["@types/pg"], "8.23.1");
      assert.equal(pkg.dependencies["temporal-polyfill"], "1.0.9");
      assert.equal(pkg.devDependencies.prisma, "8.0.1");
      assert.equal(pkg.scripts.postinstall, "prisma contract emit");
      assert.equal(pkg.scripts["db:emit"], "prisma contract emit");
      assert.equal(pkg.scripts["db:init"], "prisma db init");
      assert.equal(pkg.scripts["db:plan"], "prisma migration plan");
      assert.equal(pkg.scripts["db:migrate"], "prisma db migrate");
      assert.equal(pkg.scripts["db:verify"], "prisma db verify");

      const prismaConfig = await fs.readFile(
        path.join(result.targetDir, "prisma.config.ts"),
        "utf8"
      );
      assert.match(prismaConfig, /definePrismaConfig/);
      assert.match(prismaConfig, /contract:\s*"\.\/src\/prisma\/contract\.prisma"/);
      assert.doesNotMatch(prismaConfig, /DATABASE_URL.*!/);

      const contractPrisma = await fs.readFile(
        path.join(result.targetDir, "src/prisma/contract.prisma"),
        "utf8"
      );
      assert.match(contractPrisma, /\/\/ use prisma-8/);
      assert.match(contractPrisma, /\+postgres15/);
      assert.match(contractPrisma, /model User/);

      const contractJson = JSON.parse(
        await fs.readFile(
          path.join(result.targetDir, "src/prisma/contract.json"),
          "utf8"
        )
      );
      assert.equal(contractJson.target, "postgres");
      assert.ok(contractJson.roots?.User);
      assert.ok(contractJson.profileHash);

      const contractDts = await fs.readFile(
        path.join(result.targetDir, "src/prisma/contract.d.ts"),
        "utf8"
      );
      assert.match(contractDts, /export type Contract/);
      assert.match(contractDts, /public_User/);

      // Temporal polyfill must not be imported unnecessarily for native DateTime User model.
      const ext = variant.language === "typescript" ? "ts" : "js";
      const indexSource = await fs.readFile(
        path.join(result.targetDir, `src/index.${ext}`),
        "utf8"
      );
      assert.doesNotMatch(indexSource, /temporal-polyfill/);

      const userServicePath =
        variant.architecture === "mvc"
          ? `src/services/user.service.${ext}`
          : `src/modules/user/user.service.${ext}`;
      const userServiceSource = await fs.readFile(
        path.join(result.targetDir, userServicePath),
        "utf8"
      );
      assert.match(userServiceSource, /23505/);
      assert.match(userServiceSource, /RUNTIME\.NO_ROWS/);
      assert.doesNotMatch(userServiceSource, /P2002|P2025/);

      if (variant.language === "typescript") {
        assert.equal(pkg.main, "dist/index.js");
        assert.match(pkg.scripts.build, /prisma contract emit && tsc/);
        assert.match(pkg.scripts.build, /dist\/prisma\/contract\.json/);
        assert.match(pkg.scripts.build, /dist\/prisma\/contract\.d\.ts/);
        await assertTypeScriptProjectStructure(result.targetDir);

        // Execute the inline contract-copy step from package.json build script offline.
        const copyCommandMatch = /node -e "([^"]+)"/.exec(pkg.scripts.build);
        assert.ok(copyCommandMatch);
        await execFileAsync(process.execPath, ["-e", copyCommandMatch[1]], {
          cwd: result.targetDir,
        });
        assert.equal(
          (
            await fs.stat(path.join(result.targetDir, "dist/prisma/contract.json"))
          ).isFile(),
          true
        );
        assert.equal(
          (
            await fs.stat(path.join(result.targetDir, "dist/prisma/contract.d.ts"))
          ).isFile(),
          true
        );
      } else {
        assert.equal(pkg.main, "src/index.js");
      }

      const readme = await fs.readFile(
        path.join(result.targetDir, "README.md"),
        "utf8"
      );
      assert.match(readme, /npm run db:init/);
      assert.match(readme, /PostgreSQL 15\+/);

      await assertCommonEnvAndGitignore(result.targetDir, {
        expectDist: variant.language === "typescript",
        expectGenerated: false,
      });

      const jsFiles = result.files.filter((rel) => rel.endsWith(".js"));
      for (const rel of jsFiles) {
        await execFileAsync(process.execPath, [
          "--check",
          path.join(result.targetDir, ...rel.split("/")),
        ]);
      }
    }
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("interactive Prisma and Mongoose TypeScript prompt flows, partial flags, conflicts, and cancellation behave accurately", async () => {
  const rootTemp = await createTestRunDir("rdk-prisma-prompt-");
  try {
    // MVC + TypeScript + Prisma 8 (ORM lists Prisma first as default while also offering Mongoose)
    const outTs = createMemoryOutput();
    const inTs = createMockInputStream(["ts-prisma8", "1", "2", "1", "2", "1", "y"]);
    const resTs = await promptBackendOptions({
      cwd: rootTemp,
      stdin: inTs,
      stdout: outTs.stream,
    });
    assert.deepEqual(
      {
        confirmed: resTs.confirmed,
        projectName: resTs.projectName,
        architecture: resTs.architecture,
        language: resTs.language,
        orm: resTs.orm,
        prismaVersion: resTs.prismaVersion,
        database: resTs.database,
      },
      {
        confirmed: true,
        projectName: "ts-prisma8",
        architecture: "mvc",
        language: "typescript",
        orm: "prisma",
        prismaVersion: "8",
        database: "postgresql",
      }
    );
    assert.match(outTs.read(), /2\) TypeScript \(ESM \/ NodeNext\)/);
    assert.doesNotMatch(outTs.read(), /Prisma only/);
    assert.match(outTs.read(), /1\) Prisma \(PostgreSQL\)\r?\n\s+2\) Mongoose \(MongoDB\)/);
    assert.match(outTs.read(), /ORM:\s+Prisma 8/);
    assert.match(outTs.read(), /Database:\s+PostgreSQL/);

    // Modular + TypeScript + Prisma preserves default option 1 (Enter chooses Prisma)
    const outModTs = createMemoryOutput();
    const inModTs = createMockInputStream(["mod-ts-p7", "2", "2", "", "1", "1", "y"]);
    const resModTs = await promptBackendOptions({
      cwd: rootTemp,
      stdin: inModTs,
      stdout: outModTs.stream,
    });
    assert.equal(resModTs.confirmed, true);
    assert.equal(resModTs.architecture, "modular");
    assert.equal(resModTs.language, "typescript");
    assert.equal(resModTs.orm, "prisma");
    assert.equal(resModTs.prismaVersion, "7");
    assert.match(outModTs.read(), /1\) Prisma \(PostgreSQL\)\r?\n\s+2\) Mongoose \(MongoDB\)/);

    // MVC + TypeScript + Mongoose (choice 2 on Select ORM skips Prisma prompts)
    const outMvcTsMongo = createMemoryOutput();
    const inMvcTsMongo = createMockInputStream(["mvc-ts-mongo", "1", "2", "2", "1", "y"]);
    const resMvcTsMongo = await promptBackendOptions({
      cwd: rootTemp,
      stdin: inMvcTsMongo,
      stdout: outMvcTsMongo.stream,
    });
    assert.deepEqual(
      {
        confirmed: resMvcTsMongo.confirmed,
        projectName: resMvcTsMongo.projectName,
        architecture: resMvcTsMongo.architecture,
        language: resMvcTsMongo.language,
        orm: resMvcTsMongo.orm,
        prismaVersion: resMvcTsMongo.prismaVersion,
        database: resMvcTsMongo.database,
      },
      {
        confirmed: true,
        projectName: "mvc-ts-mongo",
        architecture: "mvc",
        language: "typescript",
        orm: "mongoose",
        prismaVersion: null,
        database: "mongodb",
      }
    );
    assert.doesNotMatch(outMvcTsMongo.read(), /Select Prisma version:/);
    assert.match(outMvcTsMongo.read(), /ORM:\s+Mongoose/);
    assert.match(outMvcTsMongo.read(), /Database:\s+MongoDB/);

    // Preselected Mongoose allows choosing TypeScript interactively without locking to JS
    const outPreMongo = createMemoryOutput();
    const inPreMongo = createMockInputStream(["1", "2", "1", "y"]);
    const resPreMongo = await promptBackendOptions({
      initialProjectName: "pre-mongo-ts",
      initialOrm: "mongoose",
      cwd: rootTemp,
      stdin: inPreMongo,
      stdout: outPreMongo.stream,
    });
    assert.equal(resPreMongo.confirmed, true);
    assert.equal(resPreMongo.language, "typescript");
    assert.equal(resPreMongo.orm, "mongoose");
    assert.equal(resPreMongo.database, "mongodb");
    assert.match(outPreMongo.read(), /2\) TypeScript \(ESM \/ NodeNext\)/);

    // Modular + JavaScript + Prisma 7 + PostgreSQL
    const outMod = createMemoryOutput();
    const inMod = createMockInputStream(["mod-p7", "2", "1", "2", "1", "1", "y"]);
    const resMod = await promptBackendOptions({
      cwd: rootTemp,
      stdin: inMod,
      stdout: outMod.stream,
    });
    assert.equal(resMod.confirmed, true);
    assert.equal(resMod.architecture, "modular");
    assert.equal(resMod.language, "javascript");
    assert.equal(resMod.orm, "prisma");
    assert.equal(resMod.prismaVersion, "7");
    assert.equal(resMod.database, "postgresql");

    // Partial CLI flags skip preselected prompts
    const outPartial = createMemoryOutput();
    const inPartial = createMockInputStream(["1", "y"]);
    const resPartial = await promptBackendOptions({
      initialProjectName: "partial-prisma",
      initialArchitecture: "modular",
      initialLanguage: "typescript",
      initialOrm: "prisma",
      initialDatabase: "postgresql",
      cwd: rootTemp,
      stdin: inPartial,
      stdout: outPartial.stream,
    });
    assert.equal(resPartial.prismaVersion, "7");
    assert.doesNotMatch(outPartial.read(), /Select architecture:/);
    assert.doesNotMatch(outPartial.read(), /Select language:/);
    assert.doesNotMatch(outPartial.read(), /Select ORM:/);
    assert.doesNotMatch(outPartial.read(), /TypeScript currently supports Prisma only/);
    assert.doesNotMatch(outPartial.read(), /Select database:/);
    assert.match(outPartial.read(), /Select Prisma version:/);

    // Confirmation rejection ("n") cancels project creation cleanly
    const outCancel = createMemoryOutput();
    const errCancel = createMemoryOutput();
    const ttyInput = createMockInputStream(
      ["cancel-api", "1", "1", "2", "1", "1", "n"],
      { isTTY: true }
    );
    const cancelCode = await handleCreateCommand(["backend"], {
      flags: { yes: false, skipInstall: true },
      cwd: rootTemp,
      logger: createLogger({ stdout: outCancel.stream, stderr: errCancel.stream }),
      stdin: ttyInput,
      stdout: outCancel.stream,
    });
    assert.equal(cancelCode, 0);
    assert.match(outCancel.read(), /Project creation cancelled/);
    assert.deepEqual(await fs.readdir(rootTemp), []);

    // Unsupported or incomplete flag combinations reject immediately before prompts
    await assert.rejects(
      () =>
        promptBackendOptions({
          initialLanguage: "typescript",
          initialDatabase: "mongodb",
          cwd: rootTemp,
          stdin: createMockInputStream([]),
          stdout: createMemoryOutput().stream,
        }),
      (err) => err instanceof CliError && /explicit ORM selection/.test(err.message)
    );
    await assert.rejects(
      () =>
        promptBackendOptions({
          initialOrm: "mongoose",
          initialPrismaVersion: "8",
          cwd: rootTemp,
          stdin: createMockInputStream([]),
          stdout: createMemoryOutput().stream,
        }),
      (err) => err instanceof CliError && /--prisma-version/.test(err.message)
    );
    await assert.rejects(
      () =>
        promptBackendOptions({
          initialOrm: "prisma",
          initialDatabase: "mongodb",
          cwd: rootTemp,
          stdin: createMockInputStream([]),
          stdout: createMemoryOutput().stream,
        }),
      (err) => err instanceof CliError && /postgresql/.test(err.message)
    );
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("generated Prisma 7 MVC JavaScript runtime verifies CRUD, P2002/P2025 errors, health, PORT validation, credential redaction, and shutdown", async () => {
  const rootTemp = await createTestRunDir("rdk-p7-runtime-");
  try {
    const generated = await generateBackendProject({
      projectName: "p7-runtime-api",
      architecture: "mvc",
      language: "javascript",
      orm: "prisma",
      prismaVersion: "7",
      database: "postgresql",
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

    await fs.mkdir(path.join(nodeModulesDir, "@prisma", "adapter-pg"), {
      recursive: true,
    });
    await fs.writeFile(
      path.join(nodeModulesDir, "@prisma", "adapter-pg", "package.json"),
      JSON.stringify({
        name: "@prisma/adapter-pg",
        version: "7.10.1",
        type: "module",
        main: "index.js",
      }),
      "utf8"
    );
    await fs.writeFile(
      path.join(nodeModulesDir, "@prisma", "adapter-pg", "index.js"),
      "export class PrismaPg { constructor(opts) { this.opts = opts; } }\n",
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
        "const middlewares = (globalThis.__p7Middlewares ??= []);",
        "const mounted = (globalThis.__p7Mounted ??= []);",
        "export function Router() {",
        "  const routes = [];",
        "  return {",
        "    routes,",
        "    use(prefix, child) { routes.push({ type: 'use', prefix, child }); },",
        "    get(p, h) { routes.push({ method: 'GET', path: p, handler: h }); },",
        "    post(p, h) { routes.push({ method: 'POST', path: p, handler: h }); },",
        "    patch(p, h) { routes.push({ method: 'PATCH', path: p, handler: h }); },",
        "    delete(p, h) { routes.push({ method: 'DELETE', path: p, handler: h }); },",
        "  };",
        "}",
        "export default function express() {",
        "  return {",
        "    use(first, second) {",
        '      if (typeof first === "function") middlewares.push(first);',
        "      else mounted.push({ prefix: first, router: second });",
        "    },",
        "    listen(_port, cb) {",
        "      globalThis.__p7ListenCalled = true;",
        "      const srv = { once() {}, close(done) { done?.(null); } };",
        "      queueMicrotask(() => {",
        "        cb?.();",
        "        globalThis.__p7ResolveListen?.();",
        "      });",
        "      return srv;",
        "    },",
        "  };",
        "}",
        "express.json = () => function jsonParser(_req, _res, next) { next?.(); };",
        "express.urlencoded = () => function urlencodedParser(_req, _res, next) { next?.(); };",
      ].join("\n"),
      "utf8"
    );

    await fs.mkdir(path.join(projectDir, "src/generated/prisma"), {
      recursive: true,
    });
    await fs.writeFile(
      path.join(projectDir, "src/generated/prisma/client.js"),
      [
        "const state = (globalThis.__p7DbState ??= {",
        "  users: [],",
        "  nextId: 1,",
        "  queryError: null,",
        "  disconnectError: null,",
        "});",
        "class PrismaClientKnownRequestError extends Error {",
        "  constructor(message, { code }) { super(message); this.code = code; }",
        "}",
        "export const Prisma = { PrismaClientKnownRequestError };",
        "export class PrismaClient {",
        "  constructor() {",
        "    this.user = {",
        "      async findMany() { return [...state.users]; },",
        "      async findUnique({ where }) { return state.users.find((u) => u.id === where.id) ?? null; },",
        "      async create({ data }) {",
        "        if (state.users.some((u) => u.email === data.email)) {",
        '          throw new PrismaClientKnownRequestError("Unique", { code: "P2002" });',
        "        }",
        "        const user = { id: state.nextId++, ...data, createdAt: new Date(), updatedAt: new Date() };",
        "        state.users.push(user);",
        "        return user;",
        "      },",
        "      async update({ where, data }) {",
        "        const idx = state.users.findIndex((u) => u.id === where.id);",
        "        if (idx === -1) throw new PrismaClientKnownRequestError('Missing', { code: 'P2025' });",
        "        if (data.email && state.users.some((u, i) => i !== idx && u.email === data.email)) {",
        "          throw new PrismaClientKnownRequestError('Unique', { code: 'P2002' });",
        "        }",
        "        state.users[idx] = { ...state.users[idx], ...data };",
        "        return state.users[idx];",
        "      },",
        "      async delete({ where }) {",
        "        const idx = state.users.findIndex((u) => u.id === where.id);",
        "        if (idx === -1) throw new PrismaClientKnownRequestError('Missing', { code: 'P2025' });",
        "        const [removed] = state.users.splice(idx, 1);",
        "        return removed;",
        "      },",
        "    };",
        "  }",
        "  async $queryRaw() { if (state.queryError) throw state.queryError; return [{ '?column?': 1 }]; }",
        "  async $disconnect() { if (state.disconnectError) throw state.disconnectError; }",
        "}",
      ].join("\n"),
      "utf8"
    );

    const runtimeScript = path.join(rootTemp, "verify-p7-runtime.mjs");
    await fs.writeFile(
      runtimeScript,
      [
        'import assert from "node:assert/strict";',
        `import { connectDB, disconnectDB } from ${JSON.stringify(pathToFileURL(path.join(projectDir, "src/config/database.js")).href)};`,
        "",
        "const listenReady = new Promise((resolve) => { globalThis.__p7ResolveListen = resolve; });",
        'process.env.DATABASE_URL = "postgresql://postgres:secret@localhost:5432/rdk";',
        `await import(${JSON.stringify(pathToFileURL(path.join(projectDir, "src/index.js")).href)});`,
        "await listenReady;",
        "",
        "const middlewares = globalThis.__p7Middlewares;",
        "const apiRouter = globalThis.__p7Mounted.find((m) => m.prefix === '/api').router;",
        "const healthRouter = apiRouter.routes.find((r) => r.prefix === '/health').child;",
        "const userRouter = apiRouter.routes.find((r) => r.prefix === '/users').child;",
        "const errorHandler = middlewares.find((fn) => fn.length === 4);",
        "",
        "function invoke(handler, req = {}) {",
        "  return new Promise((resolve) => {",
        "    const res = {",
        "      headersSent: false,",
        "      statusCode: null,",
        "      body: null,",
        "      status(c) { this.statusCode = c; return this; },",
        "      json(b) { this.body = b; resolve(this); return this; },",
        "    };",
        "    handler(req, res, (err) => {",
        "      if (err) { errorHandler(err, req, res, () => resolve(res)); }",
        "    });",
        "  });",
        "}",
        "",
        "const getLive = healthRouter.routes.find((r) => r.path === '/live').handler;",
        "const getHealth = healthRouter.routes.find((r) => r.path === '/').handler;",
        "const getUsers = userRouter.routes.find((r) => r.method === 'GET' && r.path === '/').handler;",
        "const getUser = userRouter.routes.find((r) => r.method === 'GET' && r.path === '/:id').handler;",
        "const createUser = userRouter.routes.find((r) => r.method === 'POST').handler;",
        "const updateUser = userRouter.routes.find((r) => r.method === 'PATCH').handler;",
        "const deleteUser = userRouter.routes.find((r) => r.method === 'DELETE').handler;",
        "",
        "assert.equal((await invoke(getLive)).statusCode, 200);",
        "const h1 = await invoke(getHealth);",
        "assert.equal(h1.statusCode, 200);",
        "assert.equal(h1.body.database.connected, true);",
        "",
        "const created = await invoke(createUser, { body: { name: 'Ada', email: 'ADA@EXAMPLE.COM' } });",
        "assert.equal(created.statusCode, 201);",
        "assert.equal(created.body.status, 'ok');",
        "assert.equal(created.body.data.email, 'ada@example.com');",
        "",
        "const dup = await invoke(createUser, { body: { name: 'Other', email: 'ada@example.com' } });",
        "assert.equal(dup.statusCode, 409);",
        "assert.equal(dup.body.status, 'error');",
        "assert.equal('stack' in dup.body, false);",
        "",
        "const badId = await invoke(getUser, { params: { id: 'abc' } });",
        "assert.equal(badId.statusCode, 400);",
        "assert.equal(badId.body.status, 'error');",
        "",
        "const updated = await invoke(updateUser, { params: { id: '1' }, body: { name: 'Ada L.' } });",
        "assert.equal(updated.statusCode, 200);",
        "assert.equal(updated.body.status, 'ok');",
        "assert.equal(updated.body.data.name, 'Ada L.');",
        "",
        "assert.equal((await invoke(getUsers)).body.data.length, 1);",
        "const del1 = await invoke(deleteUser, { params: { id: '1' } });",
        "assert.equal(del1.statusCode, 200);",
        "assert.deepEqual(del1.body, { status: 'ok', data: { id: 1, deleted: true } });",
        "const delMissing = await invoke(deleteUser, { params: { id: '1' } });",
        "assert.equal(delMissing.statusCode, 404);",
        "assert.equal(delMissing.body.status, 'error');",
        "",
        "const notFoundHandler = middlewares[3];",
        "const res404 = { headersSent: false, statusCode: null, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };",
        "notFoundHandler({}, res404);",
        "assert.equal(res404.statusCode, 404);",
        "assert.deepEqual(res404.body, { status: 'error', message: 'Route not found.' });",
        "const origErr = console.error;",
        "console.error = () => {};",
        "try {",
        "  const res500 = { headersSent: false, statusCode: null, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };",
        "  errorHandler(new Error('DB secret'), {}, res500, () => {});",
        "  assert.equal(res500.statusCode, 500);",
        "  assert.equal(res500.body.status, 'error');",
        "  assert.equal('stack' in res500.body, false);",
        "} finally {",
        "  console.error = origErr;",
        "}",
        "",
        "await disconnectDB();",
        "const hDown = await invoke(getHealth);",
        "assert.equal(hDown.statusCode, 503);",
        "globalThis.__p7DbState.queryError = new Error('connect ECONNREFUSED postgresql://postgres:supersecret@localhost:5432/rdk');",
        "await assert.rejects(() => connectDB('postgresql://postgres:supersecret@localhost:5432/rdk'), (err) => {",
        "  assert.doesNotMatch(err.message, /supersecret/);",
        "  assert.match(err.message, /\\*\\*\\*@/);",
        "  return true;",
        "});",
      ].join("\n"),
      "utf8"
    );

    await execFileAsync(process.execPath, [runtimeScript], { cwd: projectDir });

    const failPortRes = await execFileAsync(
      process.execPath,
      [path.join(projectDir, "src/index.js")],
      {
        cwd: projectDir,
        env: {
          ...process.env,
          PORT: "abc",
          DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/rdk",
        },
      }
    ).then(
      () => ({ exitCode: 0 }),
      (err) => ({ exitCode: err.code ?? 1, stderr: err.stderr ?? "" })
    );
    assert.equal(failPortRes.exitCode, 1);
    assert.match(failPortRes.stderr, /Invalid PORT/);
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("generated Prisma 8 Modular JavaScript runtime verifies ORM CRUD, SQLSTATE 23505, RUNTIME.NO_ROWS, SELECT 1, and health", async () => {
  const rootTemp = await createTestRunDir("rdk-p8-runtime-");
  try {
    const generated = await generateBackendProject({
      projectName: "p8-runtime-api",
      architecture: "modular",
      language: "javascript",
      orm: "prisma",
      prismaVersion: "8",
      database: "postgresql",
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

    await fs.mkdir(path.join(nodeModulesDir, "express"), { recursive: true });
    await fs.writeFile(
      path.join(nodeModulesDir, "express", "package.json"),
      JSON.stringify({ name: "express", version: "5.3.0", type: "module", main: "index.js" }),
      "utf8"
    );
    await fs.writeFile(
      path.join(nodeModulesDir, "express", "index.js"),
      [
        "const middlewares = (globalThis.__p8Middlewares ??= []);",
        "const routes = (globalThis.__p8Routes ??= {});",
        "export function Router() {",
        "  const routerRoutes = [];",
        "  return {",
        "    routes: routerRoutes,",
        "    get(p, h) { routerRoutes.push({ method: 'GET', path: p, handler: h }); },",
        "    post(p, h) { routerRoutes.push({ method: 'POST', path: p, handler: h }); },",
        "    patch(p, h) { routerRoutes.push({ method: 'PATCH', path: p, handler: h }); },",
        "    delete(p, h) { routerRoutes.push({ method: 'DELETE', path: p, handler: h }); },",
        "  };",
        "}",
        "export default function express() {",
        "  return {",
        "    use(first, second) {",
        '      if (typeof first === "function") middlewares.push(first);',
        "      else routes[first] = second;",
        "    },",
        "    get(p, h) { routes[`GET ${p}`] = h; },",
        "    listen(_port, cb) {",
        "      globalThis.__p8ListenCalled = true;",
        "      const srv = { once() {}, close(done) { done?.(null); } };",
        "      queueMicrotask(() => {",
        "        cb?.();",
        "        globalThis.__p8ResolveListen?.();",
        "      });",
        "      return srv;",
        "    },",
        "  };",
        "}",
        "express.json = () => function jsonParser(_req, _res, next) { next?.(); };",
        "express.urlencoded = () => function urlencodedParser(_req, _res, next) { next?.(); };",
      ].join("\n"),
      "utf8"
    );

    await fs.mkdir(path.join(nodeModulesDir, "@prisma", "orm-postgres"), {
      recursive: true,
    });
    await fs.writeFile(
      path.join(nodeModulesDir, "@prisma", "orm-postgres", "package.json"),
      JSON.stringify({
        name: "@prisma/orm-postgres",
        version: "8.0.1",
        type: "module",
        exports: {
          "./runtime": "./runtime.js",
          "./static": "./static.js",
        },
      }),
      "utf8"
    );
    await fs.writeFile(
      path.join(nodeModulesDir, "@prisma", "orm-postgres", "static.js"),
      "export function contractFromJson(json) { return json; }\n",
      "utf8"
    );
    await fs.writeFile(
      path.join(nodeModulesDir, "@prisma", "orm-postgres", "runtime.js"),
      [
        "const state = (globalThis.__p8DbState ??= {",
        "  users: [],",
        "  nextId: 1,",
        "  select1Count: 0,",
        "  connectError: null,",
        "});",
        "export function isStructuredError(error) {",
        '  return Boolean(error && error.isStructured === true && typeof error.code === "string");',
        "}",
        "export default function postgres({ contract }) {",
        "  return {",
        "    contract,",
        "    raw: {",
        "      sql(strings) {",
        "        return {",
        "          returnsRow() {",
        "            return { build() { return { text: strings.join('') }; } };",
        "          },",
        "        };",
        "      },",
        "    },",
        "    async connect() {",
        "      if (state.connectError) throw state.connectError;",
        "    },",
        "    async query(q) {",
        '      if (q?.text?.includes("SELECT 1")) {',
        "        state.select1Count += 1;",
        "        return [{ ok: 1 }];",
        "      }",
        "      return [];",
        "    },",
        "    async close() {},",
        "    orm: {",
        "      public: {",
        "        User: {",
        "          select() {",
        "            return { orderBy() { return { async all() { return [...state.users]; } }; } };",
        "          },",
        "          async first(where) {",
        "            return state.users.find((u) => u.id === where.id) ?? null;",
        "          },",
        "          async create(data) {",
        "            if (state.users.some((u) => u.email === data.email)) {",
        '              throw Object.assign(new Error("unique"), { sqlState: "23505" });',
        "            }",
        "            const user = { id: state.nextId++, ...data, createdAt: new Date(), updatedAt: new Date() };",
        "            state.users.push(user);",
        "            return user;",
        "          },",
        "          where(filter) {",
        "            return {",
        "              async updateFirst(data) {",
        "                const idx = state.users.findIndex((u) => u.id === filter.id);",
        "                if (idx === -1) {",
        '                  throw Object.assign(new Error("no rows"), { isStructured: true, code: "RUNTIME.NO_ROWS" });',
        "                }",
        "                state.users[idx] = { ...state.users[idx], ...data };",
        "                return state.users[idx];",
        "              },",
        "              async deleteAndCount() {",
        "                const idx = state.users.findIndex((u) => u.id === filter.id);",
        "                if (idx === -1) return 0;",
        "                state.users.splice(idx, 1);",
        "                return 1;",
        "              },",
        "            };",
        "          },",
        "        },",
        "      },",
        "    },",
        "  };",
        "}",
      ].join("\n"),
      "utf8"
    );

    const runtimeScript = path.join(rootTemp, "verify-p8-runtime.mjs");
    await fs.writeFile(
      runtimeScript,
      [
        'import assert from "node:assert/strict";',
        `import { disconnectDB } from ${JSON.stringify(pathToFileURL(path.join(projectDir, "src/config/database.js")).href)};`,
        "",
        "const listenReady = new Promise((resolve) => { globalThis.__p8ResolveListen = resolve; });",
        'process.env.DATABASE_URL = "postgresql://postgres:secret@localhost:5432/rdk";',
        `await import(${JSON.stringify(pathToFileURL(path.join(projectDir, "src/index.js")).href)});`,
        "await listenReady;",
        "",
        "assert.ok(globalThis.__p8DbState.select1Count >= 1);",
        "const routes = globalThis.__p8Routes;",
        "const middlewares = globalThis.__p8Middlewares;",
        "const errorHandler = middlewares.find((fn) => fn.length === 4);",
        "const userRoutes = routes['/api/users'].routes;",
        "",
        "function invoke(handler, req = {}) {",
        "  return new Promise((resolve) => {",
        "    const res = {",
        "      headersSent: false,",
        "      statusCode: null,",
        "      body: null,",
        "      status(c) { this.statusCode = c; return this; },",
        "      json(b) { this.body = b; resolve(this); return this; },",
        "    };",
        "    handler(req, res, (err) => {",
        "      if (err) { errorHandler(err, req, res, () => resolve(res)); }",
        "    });",
        "  });",
        "}",
        "",
        "const getLive = routes['GET /api/health/live'];",
        "const getHealth = routes['GET /api/health'];",
        "const getUsers = userRoutes.find((r) => r.method === 'GET' && r.path === '/').handler;",
        "const createUser = userRoutes.find((r) => r.method === 'POST').handler;",
        "const updateUser = userRoutes.find((r) => r.method === 'PATCH').handler;",
        "const deleteUser = userRoutes.find((r) => r.method === 'DELETE').handler;",
        "",
        "assert.equal((await invoke(getLive)).statusCode, 200);",
        "assert.equal((await invoke(getHealth)).statusCode, 200);",
        "",
        "const created = await invoke(createUser, { body: { name: 'Grace', email: 'grace@example.com' } });",
        "assert.equal(created.statusCode, 201);",
        "assert.equal(created.body.status, 'ok');",
        "const dup = await invoke(createUser, { body: { name: 'Grace2', email: 'grace@example.com' } });",
        "assert.equal(dup.statusCode, 409);",
        "assert.equal(dup.body.status, 'error');",
        "assert.equal('stack' in dup.body, false);",
        "",
        "const missingUpdate = await invoke(updateUser, { params: { id: '999' }, body: { name: 'Nope' } });",
        "assert.equal(missingUpdate.statusCode, 404);",
        "assert.equal(missingUpdate.body.status, 'error');",
        "",
        "assert.equal((await invoke(getUsers)).body.data.length, 1);",
        "const del1 = await invoke(deleteUser, { params: { id: '1' } });",
        "assert.equal(del1.statusCode, 200);",
        "assert.deepEqual(del1.body, { status: 'ok', data: { id: 1, deleted: true } });",
        "const delMissing = await invoke(deleteUser, { params: { id: '1' } });",
        "assert.equal(delMissing.statusCode, 404);",
        "assert.equal(delMissing.body.status, 'error');",
        "",
        "const notFoundHandler = middlewares[3];",
        "const res404 = { headersSent: false, statusCode: null, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };",
        "notFoundHandler({}, res404);",
        "assert.equal(res404.statusCode, 404);",
        "assert.deepEqual(res404.body, { status: 'error', message: 'Route not found.' });",
        "const origErr = console.error;",
        "console.error = () => {};",
        "try {",
        "  const res500 = { headersSent: false, statusCode: null, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };",
        "  errorHandler(new Error('DB secret'), {}, res500, () => {});",
        "  assert.equal(res500.statusCode, 500);",
        "  assert.equal(res500.body.status, 'error');",
        "  assert.equal('stack' in res500.body, false);",
        "} finally {",
        "  console.error = origErr;",
        "}",
        "",
        "await disconnectDB();",
        "assert.equal((await invoke(getHealth)).statusCode, 503);",
      ].join("\n"),
      "utf8"
    );

    await execFileAsync(process.execPath, [runtimeScript], { cwd: projectDir });

    const dbFailScript = path.join(rootTemp, "verify-p8-db-fail.mjs");
    await fs.writeFile(
      dbFailScript,
      [
        'process.env.DATABASE_URL = "postgresql://postgres:topsecret@localhost:5432/rdk";',
        "globalThis.__p8DbState = {",
        "  users: [],",
        "  nextId: 1,",
        "  select1Count: 0,",
        '  connectError: new Error("ECONNREFUSED postgresql://postgres:topsecret@localhost:5432/rdk"),',
        "};",
        `await import(${JSON.stringify(pathToFileURL(path.join(projectDir, "src/index.js")).href)});`,
      ].join("\n"),
      "utf8"
    );

    const dbFailRes = await execFileAsync(process.execPath, [dbFailScript], {
      cwd: projectDir,
    }).then(
      () => ({ exitCode: 0, stdout: "", stderr: "" }),
      (err) => ({
        exitCode: err.code ?? 1,
        stdout: err.stdout ?? "",
        stderr: err.stderr ?? "",
      })
    );
    assert.equal(dbFailRes.exitCode, 1);
    assert.match(dbFailRes.stderr, /PostgreSQL connection failed:/);
    assert.doesNotMatch(dbFailRes.stderr, /topsecret/);
    assert.match(dbFailRes.stderr, /\*\*\*@/);
    assert.doesNotMatch(dbFailRes.stdout, /Server listening/);
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("Prisma project generation preserves rollback and destination safety rules", async () => {
  const rootTemp = await createTestRunDir("rdk-prisma-safe-");
  try {
    await assert.rejects(
      () =>
        generateBackendProject({
          projectName: "../escape",
          architecture: "mvc",
          language: "typescript",
          orm: "prisma",
          prismaVersion: "8",
          cwd: rootTemp,
        }),
      CliError
    );

    const targetDir = path.join(rootTemp, "rollback-p8");
    await fs.mkdir(targetDir);
    let count = 0;
    await assert.rejects(
      () =>
        generateBackendProject({
          projectName: "rollback-p8",
          architecture: "modular",
          language: "javascript",
          orm: "prisma",
          prismaVersion: "8",
          cwd: rootTemp,
          _testHooks: {
            async copyFileImpl(src, dest, mode) {
              count += 1;
              if (count === 5) {
                await fs.mkdir(path.join(targetDir, "src"), {
                  recursive: true,
                });
                await fs.writeFile(
                  path.join(targetDir, "src", "keep.txt"),
                  "preexisting",
                  "utf8"
                );
                throw new Error("Simulated Prisma copy failure");
              }
              return fs.copyFile(src, dest, mode);
            },
          },
        }),
      (err) =>
        err instanceof CliError && /Simulated Prisma copy failure/.test(err.message)
    );
    assert.equal(
      await fs.readFile(path.join(targetDir, "src", "keep.txt"), "utf8"),
      "preexisting"
    );
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("conditional CORS integration preserves standalone defaults and configures all 12 backend variants when enabled", async () => {
  const rootTemp = await createTestRunDir("rdk-backend-cors-");
  try {
    const variants = [
      { name: "mvc-mongoose", architecture: "mvc", language: "javascript", orm: "mongoose", prismaVersion: null, database: "mongodb", entry: "src/index.js" },
      { name: "mvc-ts-mongoose", architecture: "mvc", language: "typescript", orm: "mongoose", prismaVersion: null, database: "mongodb", entry: "src/index.ts" },
      { name: "mod-mongoose", architecture: "modular", language: "javascript", orm: "mongoose", prismaVersion: null, database: "mongodb", entry: "src/index.js" },
      { name: "mod-ts-mongoose", architecture: "modular", language: "typescript", orm: "mongoose", prismaVersion: null, database: "mongodb", entry: "src/index.ts" },
      { name: "mvc-js-p7", architecture: "mvc", language: "javascript", orm: "prisma", prismaVersion: "7", database: "postgresql", entry: "src/index.js" },
      { name: "mvc-ts-p7", architecture: "mvc", language: "typescript", orm: "prisma", prismaVersion: "7", database: "postgresql", entry: "src/index.ts" },
      { name: "mod-js-p7", architecture: "modular", language: "javascript", orm: "prisma", prismaVersion: "7", database: "postgresql", entry: "src/index.js" },
      { name: "mod-ts-p7", architecture: "modular", language: "typescript", orm: "prisma", prismaVersion: "7", database: "postgresql", entry: "src/index.ts" },
      { name: "mvc-js-p8", architecture: "mvc", language: "javascript", orm: "prisma", prismaVersion: "8", database: "postgresql", entry: "src/index.js" },
      { name: "mvc-ts-p8", architecture: "mvc", language: "typescript", orm: "prisma", prismaVersion: "8", database: "postgresql", entry: "src/index.ts" },
      { name: "mod-js-p8", architecture: "modular", language: "javascript", orm: "prisma", prismaVersion: "8", database: "postgresql", entry: "src/index.js" },
      { name: "mod-ts-p8", architecture: "modular", language: "typescript", orm: "prisma", prismaVersion: "8", database: "postgresql", entry: "src/index.ts" },
    ];

    assert.equal(compatibility.packages.cors.version, "2.8.6");
    assert.equal(compatibility.packages.typesCors.version, "2.8.19");

    assert.throws(
      () => getBackendTemplateConfig({ orm: "mongoose", cors: "yes" }),
      CliError
    );
    await assert.rejects(
      () =>
        generateBackendProject({
          projectName: "invalid-cors",
          cors: "yes",
          cwd: rootTemp,
        }),
      CliError
    );

    for (const variant of variants) {
      // 1. Standalone default (cors: false)
      const standaloneCfg = getBackendTemplateConfig({
        architecture: variant.architecture,
        language: variant.language,
        orm: variant.orm,
        prismaVersion: variant.prismaVersion,
        database: variant.database,
      });
      assert.equal(Object.hasOwn(standaloneCfg.dependencies, "cors"), false);
      assert.equal(Object.hasOwn(standaloneCfg.devDependencies, "@types/cors"), false);

      const standaloneDir = path.join(rootTemp, "off");
      await fs.mkdir(standaloneDir, { recursive: true });
      const offResult = await generateBackendProject({
        projectName: `${variant.name}-off`,
        architecture: variant.architecture,
        language: variant.language,
        orm: variant.orm,
        prismaVersion: variant.prismaVersion,
        database: variant.database,
        cwd: standaloneDir,
      });

      const offPkg = JSON.parse(
        await fs.readFile(path.join(offResult.targetDir, "package.json"), "utf8")
      );
      assert.equal(Object.hasOwn(offPkg.dependencies, "cors"), false);
      assert.equal(
        Object.hasOwn(offPkg.devDependencies ?? {}, "@types/cors"),
        false
      );

      const offIndex = await fs.readFile(
        path.join(offResult.targetDir, variant.entry),
        "utf8"
      );
      assert.doesNotMatch(offIndex, /import cors from/);
      assert.doesNotMatch(offIndex, /app\.use\(cors/);
      assert.doesNotMatch(offIndex, /\{\{cors/);

      const offEnv = await fs.readFile(
        path.join(offResult.targetDir, ".env"),
        "utf8"
      );
      const offEnvExample = await fs.readFile(
        path.join(offResult.targetDir, ".env.example"),
        "utf8"
      );
      assert.doesNotMatch(offEnv, /CORS_ORIGIN/);
      assert.doesNotMatch(offEnvExample, /CORS_ORIGIN/);
      assert.doesNotMatch(offEnv, /\{\{cors/);

      // 2. CORS enabled (cors: true)
      const corsCfg = getBackendTemplateConfig({
        architecture: variant.architecture,
        language: variant.language,
        orm: variant.orm,
        prismaVersion: variant.prismaVersion,
        database: variant.database,
        cors: true,
      });
      assert.equal(corsCfg.cors, true);
      assert.equal(corsCfg.dependencies.cors, "2.8.6");
      assert.equal(
        corsCfg.devDependencies["@types/cors"],
        variant.language === "typescript" ? "2.8.19" : undefined
      );

      const corsDir = path.join(rootTemp, "on");
      await fs.mkdir(corsDir, { recursive: true });
      const onResult = await generateBackendProject({
        projectName: `${variant.name}-on`,
        architecture: variant.architecture,
        language: variant.language,
        orm: variant.orm,
        prismaVersion: variant.prismaVersion,
        database: variant.database,
        cors: true,
        cwd: corsDir,
      });

      assert.equal(
        onResult.files.includes(variant.entry),
        true,
        `Expected ${variant.entry} for ${variant.name}`
      );
      assert.equal(
        onResult.files.includes(`${variant.entry}.tmpl`),
        false
      );

      const onPkg = JSON.parse(
        await fs.readFile(path.join(onResult.targetDir, "package.json"), "utf8")
      );
      assert.equal(onPkg.dependencies.cors, "2.8.6");
      if (variant.language === "typescript") {
        assert.equal(onPkg.devDependencies["@types/cors"], "2.8.19");
      } else {
        assert.equal(
          Object.hasOwn(onPkg.devDependencies ?? {}, "@types/cors"),
          false
        );
      }

      const onIndex = await fs.readFile(
        path.join(onResult.targetDir, variant.entry),
        "utf8"
      );
      assert.match(onIndex, /^import cors from "cors";/m);
      assert.match(
        onIndex,
        /app\.use\(cors\(\{ origin: process\.env\.CORS_ORIGIN\?\.trim\(\) \|\| "http:\/\/localhost:5173" \}\)\);/
      );
      assert.doesNotMatch(onIndex, /\{\{cors/);

      const corsPos = onIndex.indexOf("app.use(cors(");
      const jsonPos = onIndex.indexOf("app.use(express.json());");
      const routesPos = onIndex.indexOf('app.use("/api');
      assert.ok(corsPos > -1 && jsonPos > corsPos);
      assert.ok(routesPos === -1 || routesPos > jsonPos);

      if (variant.language === "typescript") {
        await assertTypeScriptProjectStructure(onResult.targetDir);
      }

      const onEnv = await fs.readFile(
        path.join(onResult.targetDir, ".env"),
        "utf8"
      );
      const onEnvExample = await fs.readFile(
        path.join(onResult.targetDir, ".env.example"),
        "utf8"
      );
      assert.match(onEnv, /^CORS_ORIGIN=http:\/\/localhost:5173$/m);
      assert.match(onEnvExample, /^CORS_ORIGIN=http:\/\/localhost:5173$/m);
      assert.doesNotMatch(onEnv, /\{\{cors/);
    }
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { compatibility } from "../src/config/compatibility.js";
import { getFrontendTemplateConfig } from "../src/config/package-options.js";
import {
  parseSemverTuple,
  validateBackendOptions,
  validateCreateCommandArgs,
  validateFrontendOptions,
  validateFullstackOptions,
  validateNodeCompatibility,
} from "../src/core/validate-options.js";
import { CliError } from "../src/utils/errors.js";
import {
  ensureSafeDestination,
  inspectDestination,
  resolveSafeDestination,
} from "../src/utils/file-system.js";
import { validateProjectName } from "../src/utils/naming.js";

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

test("accepts valid lowercase project names", () => {
  assert.equal(validateProjectName("my-app"), "my-app");
  assert.equal(validateProjectName("api_v1"), "api_v1");
  assert.equal(validateProjectName("app123"), "app123");
  assert.equal(validateProjectName("my.app"), "my.app");
  assert.equal(validateProjectName("my-src-api"), "my-src-api");
  assert.equal(validateProjectName("dist-app"), "dist-app");
});

test("rejects empty, invalid, traversal, uppercase, and Windows/project reserved names", () => {
  const invalidNames = [
    "",
    "   ",
    "bad\u0000name",
    ".",
    "..",
    "../escape",
    "a/b",
    "a\\b",
    "C:app",
    "my app",
    "MyApp",
    "con",
    "CON",
    "nul.txt",
    "com1",
    "lpt9",
    "node_modules",
    ".git",
    ".env",
    "src",
    "dist",
    "-leading-dash",
    "trailing-dash-",
    "double..dot",
    "@scope/pkg",
    "a".repeat(215),
  ];

  for (const name of invalidNames) {
    assert.throws(
      () => validateProjectName(name),
      CliError,
      `Expected project name "${name}" to be rejected`
    );
  }
});

test("resolveSafeDestination prevents traversal and supports paths with spaces", async () => {
  const rootTemp = await createTestRunDir("rdk test space ");
  try {
    const resolved = resolveSafeDestination(rootTemp, "my-frontend");
    assert.equal(resolved.baseDir, path.resolve(rootTemp));
    assert.equal(resolved.targetDir, path.join(path.resolve(rootTemp), "my-frontend"));

    assert.throws(
      () => resolveSafeDestination(rootTemp, "../outside"),
      CliError
    );
    assert.throws(
      () => resolveSafeDestination(rootTemp, "nested/dir"),
      CliError
    );
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("ensureSafeDestination allows missing or empty dirs and rejects files or non-empty dirs", async () => {
  const rootTemp = await createTestRunDir("rdk-dest-");
  try {
    const fresh = await ensureSafeDestination(rootTemp, "fresh-app");
    assert.equal(fresh.exists, false);

    const emptyDir = path.join(rootTemp, "empty-app");
    await fs.mkdir(emptyDir);
    const emptyResult = await ensureSafeDestination(rootTemp, "empty-app");
    assert.equal(emptyResult.exists, true);
    assert.equal(emptyResult.isEmpty, true);

    const nonEmptyDir = path.join(rootTemp, "existing-app");
    await fs.mkdir(nonEmptyDir);
    await fs.writeFile(path.join(nonEmptyDir, "keep.txt"), "keep", "utf8");
    await assert.rejects(
      () => ensureSafeDestination(rootTemp, "existing-app"),
      CliError
    );

    const blockingFile = path.join(rootTemp, "file-collision");
    await fs.writeFile(blockingFile, "data", "utf8");
    await assert.rejects(
      () => ensureSafeDestination(rootTemp, "file-collision"),
      CliError
    );
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("validateCreateCommandArgs validates types, fullstack support, and arguments", async () => {
  await assert.rejects(() => validateCreateCommandArgs([]), CliError);
  await assert.rejects(() => validateCreateCommandArgs(["mobile"]), CliError);
  await assert.rejects(
    () => validateCreateCommandArgs(["frontend", "my-app", "extra"]),
    CliError
  );

  const rootTemp = await createTestRunDir("rdk-valid-");
  try {
    const withoutName = await validateCreateCommandArgs(["frontend"], rootTemp);
    assert.equal(withoutName.type, "frontend");
    assert.equal(withoutName.projectName, null);
    assert.equal(withoutName.destination, null);

    const withName = await validateCreateCommandArgs(
      ["backend", "my-api"],
      rootTemp
    );
    assert.equal(withName.type, "backend");
    assert.equal(withName.projectName, "my-api");
    assert.equal(
      withName.destination.targetDir,
      path.join(path.resolve(rootTemp), "my-api")
    );

    const fullstackWithoutName = await validateCreateCommandArgs(["fullstack"], rootTemp);
    assert.equal(fullstackWithoutName.type, "fullstack");
    assert.equal(fullstackWithoutName.projectName, null);
    assert.equal(fullstackWithoutName.destination, null);

    const fullstackWithName = await validateCreateCommandArgs(
      ["fullstack", "my-fullstack"],
      rootTemp
    );
    assert.equal(fullstackWithName.type, "fullstack");
    assert.equal(fullstackWithName.projectName, "my-fullstack");
    assert.equal(
      fullstackWithName.destination.targetDir,
      path.join(path.resolve(rootTemp), "my-fullstack")
    );
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("ensureSafeDestination rejects missing or non-directory baseDir", async () => {
  const rootTemp = await createTestRunDir("rdk-base-");
  try {
    const missingBase = path.join(rootTemp, "does-not-exist");
    await assert.rejects(
      () => ensureSafeDestination(missingBase, "my-app"),
      (error) => error instanceof CliError && /does not exist/.test(error.message)
    );

    const fileAsBase = path.join(rootTemp, "base-file");
    await fs.writeFile(fileAsBase, "content", "utf8");
    await assert.rejects(
      () => ensureSafeDestination(fileAsBase, "my-app"),
      (error) => error instanceof CliError && /not a directory/.test(error.message)
    );
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("ensureSafeDestination rejects active symlinks and dangling symlinks", async () => {
  const rootTemp = await createTestRunDir("rdk-symlink-");
  const symlinkType = process.platform === "win32" ? "junction" : "dir";

  try {
    const workspace = path.join(rootTemp, "workspace");
    const outsideEmpty = path.join(rootTemp, "outside-empty");
    await fs.mkdir(workspace);
    await fs.mkdir(outsideEmpty);

    const liveLink = path.join(workspace, "linked-app");
    await fs.symlink(outsideEmpty, liveLink, symlinkType);

    const liveInspection = await inspectDestination(liveLink);
    assert.equal(liveInspection.exists, true);
    assert.equal(liveInspection.isSymbolicLink, true);

    await assert.rejects(
      () => ensureSafeDestination(workspace, "linked-app"),
      (error) => error instanceof CliError && /symbolic link/.test(error.message)
    );

    const deletedTarget = path.join(rootTemp, "deleted-target");
    await fs.mkdir(deletedTarget);
    const danglingLink = path.join(workspace, "dangling-app");
    await fs.symlink(deletedTarget, danglingLink, symlinkType);
    await fs.rm(deletedTarget, { recursive: true, force: true });

    const danglingInspection = await inspectDestination(danglingLink);
    assert.equal(danglingInspection.exists, true);
    assert.equal(danglingInspection.isSymbolicLink, true);

    await assert.rejects(
      () => ensureSafeDestination(workspace, "dangling-app"),
      (error) => error instanceof CliError && /symbolic link/.test(error.message)
    );
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("validateBackendOptions supports Mongoose and Prisma 7/8 validation and Node SemVer boundaries", () => {
  assert.deepEqual(validateBackendOptions({}), {
    architecture: "mvc",
    language: "javascript",
    orm: "mongoose",
    prismaVersion: null,
    database: "mongodb",
  });
  assert.deepEqual(validateBackendOptions({ architecture: "modular" }), {
    architecture: "modular",
    language: "javascript",
    orm: "mongoose",
    prismaVersion: null,
    database: "mongodb",
  });
  assert.deepEqual(
    validateBackendOptions({
      architecture: "modular",
      language: "typescript",
      orm: "prisma",
      prismaVersion: "8",
      nodeVersion: "24.11.0",
    }),
    {
      architecture: "modular",
      language: "typescript",
      orm: "prisma",
      prismaVersion: "8",
      database: "postgresql",
    }
  );
  assert.deepEqual(
    validateBackendOptions({
      architecture: "mvc",
      language: "javascript",
      orm: "prisma",
      prismaVersion: "7",
      nodeVersion: "20.19.0",
    }),
    {
      architecture: "mvc",
      language: "javascript",
      orm: "prisma",
      prismaVersion: "7",
      database: "postgresql",
    }
  );

  assert.deepEqual(
    validateBackendOptions({
      database: "postgresql",
      prismaVersion: "8",
      nodeVersion: "24.11.0",
    }),
    {
      architecture: "mvc",
      language: "javascript",
      orm: "prisma",
      prismaVersion: "8",
      database: "postgresql",
    }
  );
  assert.deepEqual(
    validateBackendOptions({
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
      language: "typescript",
      orm: "mongoose",
    }),
    {
      architecture: "mvc",
      language: "typescript",
      orm: "mongoose",
      prismaVersion: null,
      database: "mongodb",
    }
  );
  assert.deepEqual(
    validateBackendOptions({
      architecture: "MODULAR",
      language: "TypeScript",
      orm: "MONGOOSE",
      database: "MongoDB",
      nodeVersion: "20.19.0",
    }),
    {
      architecture: "modular",
      language: "typescript",
      orm: "mongoose",
      prismaVersion: null,
      database: "mongodb",
    }
  );
  assert.deepEqual(
    validateBackendOptions({
      architecture: "MODULAR",
      language: "TypeScript",
      orm: "PRISMA",
      prismaVersion: "8",
      database: "PostgreSQL",
      nodeVersion: "24.11.0",
    }),
    {
      architecture: "modular",
      language: "typescript",
      orm: "prisma",
      prismaVersion: "8",
      database: "postgresql",
    }
  );

  assert.throws(
    () =>
      validateBackendOptions({
        language: "typescript",
        database: "mongodb",
      }),
    (err) => err instanceof CliError && /explicit ORM selection/.test(err.message)
  );
  // Mongoose preserves Phase 0 scaffolding compatibility in validateBackendOptions,
  // while strict compatibility rejects <20.19.0 directly.
  assert.doesNotThrow(() =>
    validateBackendOptions({
      language: "typescript",
      orm: "mongoose",
      nodeVersion: "20.18.9",
    })
  );
  assert.throws(
    () =>
      validateNodeCompatibility(
        { orm: "mongoose", language: "typescript" },
        "20.18.9"
      ),
    CliError
  );

  // Invalid architecture / ORM / database / TypeScript / version rules
  for (const invalid of [
    null,
    [],
    "mvc",
    { architecture: "clean" },
    { language: "python" },
    { orm: "drizzle" },
    { database: "mongoose" },
    { database: "postgresql" },
    { orm: "mongoose", database: "postgresql" },
    { orm: "prisma", database: "mongodb", prismaVersion: "7" },
    { language: "typescript" },
    { language: "typescript", database: "mongodb" },
    { orm: "prisma" },
    { orm: "prisma", prismaVersion: "6" },
    { orm: "prisma", prismaVersion: "9" },
    { orm: "prisma", prismaVersion: 8 },
    { orm: "mongoose", prismaVersion: "7" },
  ]) {
    assert.throws(() => validateBackendOptions(invalid), CliError);
  }

  // SemVer parsing and Node compatibility boundaries (including prereleases)
  assert.deepEqual(parseSemverTuple("v22.18.0-rc.1"), {
    major: 22,
    minor: 18,
    patch: 0,
    isPrerelease: true,
  });
  assert.throws(() => parseSemverTuple("22.18"), CliError);
  assert.throws(() => parseSemverTuple("22.018.0"), CliError);

  assert.doesNotThrow(() =>
    validateNodeCompatibility({ orm: "mongoose" }, "20.19.0")
  );
  assert.throws(
    () => validateNodeCompatibility({ orm: "mongoose" }, "20.18.0"),
    CliError
  );
  assert.throws(
    () => validateNodeCompatibility({ orm: "mongoose" }, "20.19.0-rc.1"),
    CliError
  );

  for (const ver of ["20.19.0", "20.19.1-alpha.1", "22.12.0", "24.0.0"]) {
    assert.doesNotThrow(() =>
      validateNodeCompatibility({ orm: "prisma", prismaVersion: "7" }, ver)
    );
  }
  for (const ver of ["20.18.9", "20.19.0-rc.1", "22.11.0", "23.11.0"]) {
    assert.throws(
      () =>
        validateNodeCompatibility({ orm: "prisma", prismaVersion: "7" }, ver),
      CliError
    );
  }

  for (const ver of ["22.18.0", "24.11.1-rc.0", "26.0.0", "26.10.0"]) {
    assert.doesNotThrow(() =>
      validateNodeCompatibility({ orm: "prisma", prismaVersion: "8" }, ver)
    );
  }
  for (const ver of ["20.19.0", "22.17.9", "22.18.0-alpha.1", "24.10.0", "25.0.0"]) {
    assert.throws(
      () =>
        validateNodeCompatibility({ orm: "prisma", prismaVersion: "8" }, ver),
      CliError
    );
  }
});

test("validateFrontendOptions enforces Phase 4 React MVC JS/TS options and Vite 8 Node boundaries", () => {
  assert.deepEqual(validateFrontendOptions({ nodeVersion: "20.19.0" }), {
    architecture: "mvc",
    language: "javascript",
    styling: "plain",
    state: "none",
    router: false,
    axios: false,
  });

  assert.deepEqual(
    validateFrontendOptions({
      architecture: "MVC",
      language: "JavaScript",
      styling: "Tailwind",
      state: "Redux",
      router: true,
      axios: true,
      nodeVersion: "22.12.0",
    }),
    {
      architecture: "mvc",
      language: "javascript",
      styling: "tailwind",
      state: "redux",
      router: true,
      axios: true,
    }
  );

  assert.deepEqual(
    validateFrontendOptions({
      architecture: "MVC",
      language: "TypeScript",
      state: "NONE",
      router: true,
      axios: false,
      nodeVersion: "20.19.0",
    }),
    {
      architecture: "mvc",
      language: "typescript",
      styling: "plain",
      state: "none",
      router: true,
      axios: false,
    }
  );

  assert.deepEqual(
    validateFrontendOptions({
      architecture: "MODULAR",
      language: "TypeScript",
      styling: "TAILWIND",
      state: "REDUX",
      router: true,
      axios: true,
      nodeVersion: "22.12.0",
    }),
    {
      architecture: "modular",
      language: "typescript",
      styling: "tailwind",
      state: "redux",
      router: true,
      axios: true,
    }
  );

  for (const invalid of [
    null,
    [],
    "mvc",
    { architecture: "clean" },
    { language: "python" },
    { styling: "bootstrap" },
    { styling: 123 },
    { state: "zustand" },
    { state: 123 },
    { router: "yes" },
    { axios: 1 },
    { nodeVersion: "20.18.9" },
  ]) {
    assert.throws(() => validateFrontendOptions(invalid), CliError);
  }

  for (const ver of ["20.19.0", "20.20.0", "22.12.0", "24.0.0", "26.0.0"]) {
    assert.doesNotThrow(() =>
      validateNodeCompatibility({ type: "frontend" }, ver)
    );
  }
  for (const ver of ["20.18.9", "20.19.0-rc.1", "21.0.0", "22.11.9"]) {
    assert.throws(
      () => validateNodeCompatibility({ type: "frontend" }, ver),
      CliError
    );
  }
});

test("getFrontendTemplateConfig applies Redux dependencies and overlay subdirs conditionally", () => {
  const plainDefault = getFrontendTemplateConfig();
  assert.equal(plainDefault.state, "none");
  assert.deepEqual(plainDefault.optionSubdirs, []);
  assert.equal(Object.hasOwn(plainDefault.dependencies, "@reduxjs/toolkit"), false);
  assert.equal(Object.hasOwn(plainDefault.dependencies, "react-redux"), false);

  const mvcJsRedux = getFrontendTemplateConfig({ state: "redux" });
  assert.equal(mvcJsRedux.state, "redux");
  assert.deepEqual(mvcJsRedux.optionSubdirs, ["frontend/mvc/js-redux"]);
  assert.deepEqual(mvcJsRedux.dependencies, {
    "@reduxjs/toolkit": compatibility.packages.reduxToolkit.version,
    react: compatibility.packages.react.version,
    "react-dom": compatibility.packages.reactDom.version,
    "react-redux": compatibility.packages.reactRedux.version,
  });

  const modTsFullRedux = getFrontendTemplateConfig({
    architecture: "modular",
    language: "typescript",
    styling: "tailwind",
    state: "redux",
    router: true,
    axios: true,
  });
  assert.equal(modTsFullRedux.state, "redux");
  assert.deepEqual(modTsFullRedux.optionSubdirs, [
    "frontend/modular/ts-axios",
    "frontend/modular/ts-router",
    "frontend/modular/ts-router-axios",
    "frontend/modular/ts-redux",
  ]);
  assert.equal(
    modTsFullRedux.dependencies["@reduxjs/toolkit"],
    compatibility.packages.reduxToolkit.version
  );
  assert.equal(
    modTsFullRedux.dependencies["react-redux"],
    compatibility.packages.reactRedux.version
  );

  assert.throws(
    () => getFrontendTemplateConfig({ state: "mobx" }),
    (error) => error instanceof CliError && /Unsupported frontend state/.test(error.message)
  );
});

test("validateFullstackOptions resolves defaults, override precedence, backend inference, and Node checks", () => {
  // Default fullstack: frontend Axios on, MVC JS + backend MVC JS Mongoose MongoDB
  assert.deepEqual(validateFullstackOptions({ nodeVersion: "22.12.0" }), {
    frontend: {
      architecture: "mvc",
      language: "javascript",
      styling: "plain",
      state: "none",
      router: false,
      axios: true,
    },
    backend: {
      architecture: "mvc",
      language: "javascript",
      orm: "mongoose",
      prismaVersion: null,
      database: "mongodb",
    },
  });

  // Shorthand flags overridden by specific frontend/backend flags; frontend TS does not change backend ORM
  assert.deepEqual(
    validateFullstackOptions({
      architecture: "modular",
      frontendArchitecture: "mvc",
      language: "typescript",
      backendLanguage: "javascript",
      styling: "tailwind",
      state: "redux",
      router: true,
      axios: false,
      nodeVersion: "22.12.0",
    }),
    {
      frontend: {
        architecture: "mvc",
        language: "typescript",
        styling: "tailwind",
        state: "redux",
        router: true,
        axios: false,
      },
      backend: {
        architecture: "modular",
        language: "javascript",
        orm: "mongoose",
        prismaVersion: null,
        database: "mongodb",
      },
    }
  );

  // Frontend TS alone keeps backend on JS + Mongoose
  assert.deepEqual(
    validateFullstackOptions({
      frontendLanguage: "typescript",
      nodeVersion: "20.19.0",
    }),
    {
      frontend: {
        architecture: "mvc",
        language: "typescript",
        styling: "plain",
        state: "none",
        router: false,
        axios: true,
      },
      backend: {
        architecture: "mvc",
        language: "javascript",
        orm: "mongoose",
        prismaVersion: null,
        database: "mongodb",
      },
    }
  );

  // Backend TS defaults to Prisma + PostgreSQL when Prisma version is provided
  assert.deepEqual(
    validateFullstackOptions({
      backendLanguage: "TypeScript",
      prismaVersion: "8",
      nodeVersion: "24.11.0",
    }),
    {
      frontend: {
        architecture: "mvc",
        language: "javascript",
        styling: "plain",
        state: "none",
        router: false,
        axios: true,
      },
      backend: {
        architecture: "mvc",
        language: "typescript",
        orm: "prisma",
        prismaVersion: "8",
        database: "postgresql",
      },
    }
  );

  // Explicit PostgreSQL infers Prisma
  assert.deepEqual(
    validateFullstackOptions({
      database: "postgresql",
      prismaVersion: "7",
      nodeVersion: "20.19.0",
    }),
    {
      frontend: {
        architecture: "mvc",
        language: "javascript",
        styling: "plain",
        state: "none",
        router: false,
        axios: true,
      },
      backend: {
        architecture: "mvc",
        language: "javascript",
        orm: "prisma",
        prismaVersion: "7",
        database: "postgresql",
      },
    }
  );

  // Backend TS with explicit Mongoose ORM is supported across MVC and Modular
  assert.deepEqual(
    validateFullstackOptions({
      backendLanguage: "typescript",
      orm: "mongoose",
      nodeVersion: "20.19.0",
    }),
    {
      frontend: {
        architecture: "mvc",
        language: "javascript",
        styling: "plain",
        state: "none",
        router: false,
        axios: true,
      },
      backend: {
        architecture: "mvc",
        language: "typescript",
        orm: "mongoose",
        prismaVersion: null,
        database: "mongodb",
      },
    }
  );
  assert.deepEqual(
    validateFullstackOptions({
      backendArchitecture: "modular",
      backendLanguage: "TypeScript",
      orm: "MONGOOSE",
      database: "MongoDB",
      nodeVersion: "22.12.0",
    }),
    {
      frontend: {
        architecture: "mvc",
        language: "javascript",
        styling: "plain",
        state: "none",
        router: false,
        axios: true,
      },
      backend: {
        architecture: "modular",
        language: "typescript",
        orm: "mongoose",
        prismaVersion: null,
        database: "mongodb",
      },
    }
  );

  // Interactive prompt pre-validation can omit prismaVersion temporarily
  assert.equal(
    validateFullstackOptions({
      backendLanguage: "typescript",
      requirePrismaVersion: false,
      nodeVersion: "22.12.0",
    }).backend.orm,
    "prisma"
  );

  assert.throws(
    () =>
      validateFullstackOptions({
        backendLanguage: "typescript",
        database: "mongodb",
        nodeVersion: "22.12.0",
      }),
    (err) => err instanceof CliError && /explicit ORM selection/.test(err.message)
  );

  for (const invalid of [
    null,
    [],
    "fullstack",
    { architecture: "clean", frontendArchitecture: "mvc" },
    { language: "python", backendLanguage: "javascript" },
    { backendLanguage: "typescript" },
    { language: "typescript" },
    { language: "typescript", database: "mongodb" },
    { database: "postgresql" },
    { backendLanguage: "typescript", database: "mongodb" },
    { orm: "prisma", database: "mongodb", prismaVersion: "7" },
    { orm: "mongoose", prismaVersion: "7" },
    { axios: "no" },
    { nodeVersion: "20.18.9" },
    { backendLanguage: "typescript", orm: "mongoose", nodeVersion: "20.18.9" },
    { backendLanguage: "typescript", prismaVersion: "8", nodeVersion: "20.19.0" },
  ]) {
    assert.throws(() => validateFullstackOptions(invalid), CliError);
  }
});

import assert from "node:assert/strict";
import test from "node:test";
import { parseCliArgs } from "../src/core/parse-args.js";
import { CliError } from "../src/utils/errors.js";

test("parses empty args and help flags as root help", () => {
  assert.deepEqual(parseCliArgs([]), {
    command: "help",
    topic: "root",
    help: true,
    args: [],
  });

  assert.deepEqual(parseCliArgs(["--help"]), {
    command: "help",
    topic: "root",
    help: true,
    args: [],
  });

  assert.deepEqual(parseCliArgs(["-h"]), {
    command: "help",
    topic: "root",
    help: true,
    args: [],
  });

  assert.deepEqual(parseCliArgs(["help"]), {
    command: "help",
    topic: "root",
    help: true,
    args: [],
  });
});

test("parses help for create subcommand", () => {
  assert.deepEqual(parseCliArgs(["help", "create"]), {
    command: "help",
    topic: "create",
    help: true,
    args: [],
  });

  assert.deepEqual(parseCliArgs(["create", "--help"]), {
    command: "create",
    topic: null,
    help: true,
    flags: {
      yes: false,
      skipInstall: false,
    },
    args: [],
  });

  assert.deepEqual(parseCliArgs(["create", "frontend", "-h"]), {
    command: "create",
    topic: null,
    help: true,
    flags: {
      yes: false,
      skipInstall: false,
    },
    args: ["frontend"],
  });
});

test("parses version flags", () => {
  assert.deepEqual(parseCliArgs(["--version"]), {
    command: "version",
    topic: null,
    help: false,
    args: [],
  });

  assert.deepEqual(parseCliArgs(["-v"]), {
    command: "version",
    topic: null,
    help: false,
    args: [],
  });
});

test("parses create command with type, optional project name, and create flags", () => {
  assert.deepEqual(parseCliArgs(["create", "frontend"]), {
    command: "create",
    topic: null,
    help: false,
    flags: {
      yes: false,
      skipInstall: false,
    },
    args: ["frontend"],
  });

  assert.deepEqual(parseCliArgs(["create", "backend", "my-api"]), {
    command: "create",
    topic: null,
    help: false,
    flags: {
      yes: false,
      skipInstall: false,
    },
    args: ["backend", "my-api"],
  });

  assert.deepEqual(
    parseCliArgs(["create", "backend", "my-api", "--yes", "--skip-install"]),
    {
      command: "create",
      topic: null,
      help: false,
      flags: {
        yes: true,
        skipInstall: true,
      },
      args: ["backend", "my-api"],
    }
  );

  assert.deepEqual(
    parseCliArgs([
      "create",
      "backend",
      "my-api",
      "--architecture",
      "modular",
      "--yes",
      "--skip-install",
    ]),
    {
      command: "create",
      topic: null,
      help: false,
      flags: {
        yes: true,
        skipInstall: true,
        architecture: "modular",
      },
      args: ["backend", "my-api"],
    }
  );

  assert.deepEqual(
    parseCliArgs(["create", "backend", "my-api", "--architecture=mvc"]),
    {
      command: "create",
      topic: null,
      help: false,
      flags: {
        yes: false,
        skipInstall: false,
        architecture: "mvc",
      },
      args: ["backend", "my-api"],
    }
  );

  assert.deepEqual(parseCliArgs(["create", "backend", "-y"]), {
    command: "create",
    topic: null,
    help: false,
    flags: {
      yes: true,
      skipInstall: false,
    },
    args: ["backend"],
  });

  assert.deepEqual(parseCliArgs(["create", "frontend", "--", "-bad-name"]), {
    command: "create",
    topic: null,
    help: false,
    flags: {
      yes: false,
      skipInstall: false,
    },
    args: ["frontend", "-bad-name"],
  });
});

test("rejects unknown options, unknown commands, and invalid flag combinations", () => {
  assert.throws(() => parseCliArgs(["--unknown"]), CliError);
  assert.throws(() => parseCliArgs(["init"]), CliError);
  assert.throws(() => parseCliArgs(["--version", "create"]), CliError);
  assert.throws(() => parseCliArgs(["create", "--version"]), CliError);
  assert.throws(() => parseCliArgs(["create", "-v"]), CliError);
  assert.throws(() => parseCliArgs(["create", "--version", "--help"]), CliError);
  assert.throws(() => parseCliArgs(["--version", "--help"]), CliError);
  assert.throws(() => parseCliArgs(["-v", "-h"]), CliError);
  assert.throws(() => parseCliArgs(["--yes"]), CliError);
  assert.throws(() => parseCliArgs(["--skip-install"]), CliError);
  assert.throws(() => parseCliArgs(["--architecture", "modular"]), CliError);
  assert.throws(() => parseCliArgs(["--version", "--yes"]), CliError);
  assert.throws(() => parseCliArgs(["--version", "--skip-install"]), CliError);
  assert.throws(
    () => parseCliArgs(["--version", "--architecture", "modular"]),
    CliError
  );
  assert.throws(() => parseCliArgs(["help", "--yes"]), CliError);
  assert.throws(() => parseCliArgs(["help", "create", "--skip-install"]), CliError);
  assert.throws(
    () => parseCliArgs(["help", "--architecture", "modular"]),
    CliError
  );
  assert.throws(
    () => parseCliArgs(["help", "create", "--architecture", "modular"]),
    CliError
  );
  assert.throws(
    () => parseCliArgs(["create", "backend", "--architecture"]),
    CliError
  );
  assert.throws(
    () => parseCliArgs(["create", "backend", "--architecture", "--yes"]),
    CliError
  );
  assert.throws(
    () => parseCliArgs(["create", "backend", "--architecture="]),
    CliError
  );
  assert.throws(() => parseCliArgs(["help", "unknown"]), CliError);
  assert.throws(() => parseCliArgs(["help", "create", "extra"]), CliError);
});

test("parses Phase 3 options and enforces duplicate, missing-value, and conflict rules", () => {
  assert.deepEqual(
    parseCliArgs([
      "create",
      "backend",
      "my-api",
      "--architecture",
      "modular",
      "--language",
      "typescript",
      "--orm",
      "prisma",
      "--prisma-version",
      "8",
      "--database",
      "postgresql",
      "--yes",
      "--skip-install",
    ]),
    {
      command: "create",
      topic: null,
      help: false,
      flags: {
        yes: true,
        skipInstall: true,
        architecture: "modular",
        language: "typescript",
        orm: "prisma",
        prismaVersion: "8",
        database: "postgresql",
      },
      args: ["backend", "my-api"],
    }
  );

  assert.deepEqual(
    parseCliArgs([
      "create",
      "backend",
      "my-api",
      "--language=javascript",
      "--orm=prisma",
      "--prisma-version=7",
      "--database=postgresql",
    ]),
    {
      command: "create",
      topic: null,
      help: false,
      flags: {
        yes: false,
        skipInstall: false,
        language: "javascript",
        orm: "prisma",
        prismaVersion: "7",
        database: "postgresql",
      },
      args: ["backend", "my-api"],
    }
  );

  // Positional arguments after `--` (including repeated `-y`) must not be treated as duplicate flags.
  assert.deepEqual(parseCliArgs(["create", "frontend", "--", "-y", "-y"]), {
    command: "create",
    topic: null,
    help: false,
    flags: {
      yes: false,
      skipInstall: false,
    },
    args: ["frontend", "-y", "-y"],
  });

  const duplicateCases = [
    ["create", "backend", "my-api", "--yes", "--yes"],
    ["create", "backend", "my-api", "-y", "--yes"],
    ["create", "backend", "my-api", "-yy"],
    ["create", "backend", "--help", "-h"],
    ["--version", "-v"],
    ["create", "backend", "--skip-install", "--skip-install"],
    ["create", "backend", "my-api", "--architecture", "mvc", "--architecture", "modular"],
    ["create", "backend", "my-api", "--language", "javascript", "--language", "typescript"],
    ["create", "backend", "my-api", "--orm", "prisma", "--orm", "mongoose"],
    ["create", "backend", "my-api", "--prisma-version", "7", "--prisma-version", "8"],
    ["create", "backend", "my-api", "--database", "postgresql", "--database", "mongodb"],
  ];

  for (const argv of duplicateCases) {
    assert.throws(
      () => parseCliArgs(argv),
      (error) => error instanceof CliError && /Duplicate option/i.test(error.message),
      `Expected duplicate error for: ${argv.join(" ")}`
    );
  }

  for (const argv of [
    ["create", "backend", "--language"],
    ["create", "backend", "--orm"],
    ["create", "backend", "--prisma-version"],
    ["create", "backend", "--database"],
    ["create", "backend", "--language="],
    ["create", "backend", "--orm", "   "],
    ["create", "backend", "--prisma-version", "--yes"],
    ["create", "backend", "--database", "--yes"],
  ]) {
    assert.throws(() => parseCliArgs(argv), CliError);
  }

  for (const argv of [
    ["--orm", "prisma"],
    ["--language", "typescript"],
    ["--prisma-version", "8"],
    ["--database", "postgresql"],
    ["help", "--orm", "prisma"],
    ["help", "create", "--prisma-version", "8"],
    ["--version", "--orm", "prisma"],
    ["create", "--version", "--language", "typescript"],
  ]) {
    assert.throws(() => parseCliArgs(argv), CliError);
  }
});

test("normalizes supported enum option values and surfaces clear errors for leading-hyphen project names", () => {
  assert.deepEqual(
    parseCliArgs([
      "create",
      "backend",
      "MyProjectCheck",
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
    ]),
    {
      command: "create",
      topic: null,
      help: false,
      flags: {
        yes: false,
        skipInstall: false,
        architecture: "modular",
        language: "typescript",
        orm: "prisma",
        prismaVersion: "8",
        database: "postgresql",
      },
      args: ["backend", "MyProjectCheck"],
    }
  );

  // Unsupported values remain un-normalized so validation reports the original value.
  assert.equal(
    parseCliArgs(["create", "backend", "my-api", "--architecture", "CLEAN"]).flags
      .architecture,
    "CLEAN"
  );

  for (const argv of [
    ["create", "backend", "-hyphen"],
    ["create", "backend", "-hyphen", "--yes"],
    ["create", "backend", "--yes", "-hyphen"],
    ["create", "frontend", "-bad-name"],
  ]) {
    assert.throws(
      () => parseCliArgs(argv),
      (error) => error instanceof CliError && /Invalid project name/.test(error.message),
      `Expected invalid project name error for: ${argv.join(" ")}`
    );
  }

  assert.throws(
    () => parseCliArgs(["create", "backend", "--invalid-flag"]),
    (error) => error instanceof CliError && /Unknown option '--invalid-flag'/.test(error.message)
  );
  assert.throws(
    () => parseCliArgs(["create", "backend", "--architecture", "-hyphen"]),
    (error) =>
      error instanceof CliError &&
      /requires a value|argument is ambiguous/.test(error.message)
  );
});

test("parses Phase 4 frontend options (--language, --router, --axios) and enforces conflicts", () => {
  assert.deepEqual(
    parseCliArgs([
      "create",
      "frontend",
      "my-ui",
      "--architecture",
      "MVC",
      "--language",
      "JavaScript",
      "--styling",
      "Tailwind",
      "--state",
      "Redux",
      "--router",
      "--axios",
      "--yes",
      "--skip-install",
    ]),
    {
      command: "create",
      topic: null,
      help: false,
      flags: {
        yes: true,
        skipInstall: true,
        architecture: "mvc",
        language: "javascript",
        styling: "tailwind",
        state: "redux",
        router: true,
        axios: true,
      },
      args: ["frontend", "my-ui"],
    }
  );

  assert.deepEqual(
    parseCliArgs([
      "create",
      "frontend",
      "my-ts-ui",
      "--language",
      "TypeScript",
      "--state",
      "NONE",
      "--router",
      "--yes",
    ]),
    {
      command: "create",
      topic: null,
      help: false,
      flags: {
        yes: true,
        skipInstall: false,
        language: "typescript",
        state: "none",
        router: true,
      },
      args: ["frontend", "my-ts-ui"],
    }
  );

  for (const argv of [
    ["create", "frontend", "my-ui", "--router", "--router"],
    ["create", "frontend", "my-ui", "--axios", "--axios"],
    ["create", "frontend", "my-ui", "--styling", "plain", "--styling", "tailwind"],
    ["create", "frontend", "my-ui", "--styling", ""],
    ["create", "frontend", "my-ui", "--styling", "-tailwind"],
    ["create", "frontend", "my-ui", "--state", "none", "--state", "redux"],
    ["create", "frontend", "my-ui", "--state", ""],
    ["create", "frontend", "my-ui", "--state", "-redux"],
    ["--router"],
    ["--axios"],
    ["--styling", "tailwind"],
    ["--state", "redux"],
    ["help", "--router"],
    ["help", "create", "--axios"],
    ["help", "create", "--styling", "tailwind"],
    ["help", "create", "--state", "redux"],
    ["--version", "--router"],
    ["create", "--version", "--axios"],
    ["create", "--version", "--styling", "tailwind"],
    ["create", "--version", "--state", "redux"],
  ]) {
    assert.throws(() => parseCliArgs(argv), CliError);
  }

  assert.throws(
    () => parseCliArgs(["create", "frontend", "-bad-name", "--router"]),
    (error) =>
      error instanceof CliError && /Invalid project name/.test(error.message)
  );
});

test("parses Phase 7 fullstack flags, case normalization, and --no-axios", () => {
  assert.deepEqual(
    parseCliArgs([
      "create",
      "fullstack",
      "my-fullstack",
      "--architecture",
      "modular",
      "--frontend-architecture",
      "MVC",
      "--backend-architecture",
      "MODULAR",
      "--language",
      "javascript",
      "--frontend-language",
      "TypeScript",
      "--backend-language",
      "JavaScript",
      "--styling",
      "Tailwind",
      "--state",
      "Redux",
      "--orm",
      "mongoose",
      "--database",
      "mongodb",
      "--router",
      "--no-axios",
      "--yes",
      "--skip-install",
    ]),
    {
      command: "create",
      topic: null,
      help: false,
      flags: {
        yes: true,
        skipInstall: true,
        architecture: "modular",
        frontendArchitecture: "mvc",
        backendArchitecture: "modular",
        language: "javascript",
        frontendLanguage: "typescript",
        backendLanguage: "javascript",
        styling: "tailwind",
        state: "redux",
        orm: "mongoose",
        database: "mongodb",
        router: true,
        axios: false,
      },
      args: ["fullstack", "my-fullstack"],
    }
  );

  assert.deepEqual(
    parseCliArgs(["create", "fullstack", "app", "--axios"]),
    {
      command: "create",
      topic: null,
      help: false,
      flags: {
        yes: false,
        skipInstall: false,
        axios: true,
      },
      args: ["fullstack", "app"],
    }
  );

  for (const argv of [
    ["create", "fullstack", "app", "--axios", "--no-axios"],
    ["create", "fullstack", "app", "--no-axios", "--axios"],
    ["create", "fullstack", "app", "--no-axios", "--no-axios"],
    ["create", "fullstack", "app", "--frontend-architecture", "mvc", "--frontend-architecture", "modular"],
    ["create", "fullstack", "app", "--backend-architecture", "mvc", "--backend-architecture", "modular"],
    ["create", "fullstack", "app", "--frontend-language", "javascript", "--frontend-language", "typescript"],
    ["create", "fullstack", "app", "--backend-language", "javascript", "--backend-language", "typescript"],
    ["create", "fullstack", "app", "--frontend-architecture"],
    ["create", "fullstack", "app", "--backend-architecture", ""],
    ["create", "fullstack", "app", "--frontend-language", "--yes"],
    ["create", "fullstack", "app", "--backend-language", "-ts"],
    ["create", "fullstack", "app", "--no-router"],
    ["--frontend-architecture", "mvc"],
    ["--backend-language", "typescript"],
    ["--no-axios"],
    ["help", "--frontend-language", "typescript"],
    ["help", "create", "--no-axios"],
    ["--version", "--backend-architecture", "modular"],
    ["create", "--version", "--no-axios"],
  ]) {
    assert.throws(() => parseCliArgs(argv), CliError, `Expected failure for: ${argv.join(" ")}`);
  }
});

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { installDependencies } from "../src/core/install-dependencies.js";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const MYBED_DIR = fileURLToPath(new URL("./mybed", import.meta.url));
const INSTALLER_URL = pathToFileURL(
  path.join(REPO_ROOT, "src/core/install-dependencies.js")
).href;
const CREATE_URL = pathToFileURL(
  path.join(REPO_ROOT, "src/commands/create.js")
).href;
const LOGGER_URL = pathToFileURL(
  path.join(REPO_ROOT, "src/utils/logger.js")
).href;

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

function buildSanitizedEnv(overrides = {}) {
  const env = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (key.toLowerCase() === "npm_execpath") {
      continue;
    }
    env[key] = value;
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (key.toLowerCase() === "path") {
      for (const existingKey of Object.keys(env)) {
        if (existingKey.toLowerCase() === "path") {
          delete env[existingKey];
        }
      }
      env.PATH = value;
      continue;
    }
    if (value === undefined) {
      delete env[key];
    } else {
      env[key] = value;
    }
  }
  return env;
}

function runModuleDriver(scriptSource, env, hooks = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["--input-type=module", "-e", scriptSource],
      {
        cwd: REPO_ROOT,
        env,
        stdio: ["pipe", "pipe", "pipe"],
      }
    );

    let stdoutBytes = 0;
    let stderrBytes = 0;
    const stdoutChunks = [];
    const stderrChunks = [];

    const checkChunks = () => {
      if (typeof hooks.onOutput === "function") {
        hooks.onOutput({
          stdout: Buffer.concat(stdoutChunks).toString("utf8"),
          stderr: Buffer.concat(stderrChunks).toString("utf8"),
        });
      }
    };

    child.stdout.on("data", (chunk) => {
      stdoutBytes += chunk.length;
      if (hooks.collectText !== false) {
        stdoutChunks.push(chunk);
      }
      checkChunks();
    });

    child.stderr.on("data", (chunk) => {
      stderrBytes += chunk.length;
      if (hooks.collectText !== false) {
        stderrChunks.push(chunk);
      }
      checkChunks();
    });

    child.once("error", reject);
    child.once("close", (code, signal) => {
      // Close our write end only when child has exited to keep non-TTY stdin open during execution.
      child.stdin.end();
      resolve({
        code,
        signal,
        stdoutBytes,
        stderrBytes,
        stdout: Buffer.concat(stdoutChunks).toString("utf8"),
        stderr: Buffer.concat(stderrChunks).toString("utf8"),
      });
    });
  });
}

test("installDependencies streams stdout and stderr live and avoids hanging on non-TTY stdin", async () => {
  const rootTemp = await createTestRunDir("rdk-install-stream-");
  try {
    const targetDir = path.join(rootTemp, "app");
    const stubPath = path.join(rootTemp, "fake-npm.js");
    const flagPath = path.join(rootTemp, "release.flag");
    const recordPath = path.join(rootTemp, "record.json");
    const resultPath = path.join(rootTemp, "result.json");

    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(
      stubPath,
      [
        'import fs from "node:fs";',
        'import fsp from "node:fs/promises";',
        `const flagPath = ${JSON.stringify(flagPath)};`,
        `const recordPath = ${JSON.stringify(recordPath)};`,
        "const stdinBytes = fs.readFileSync(0).length;",
        "const stdinIsTTY = Boolean(process.stdin.isTTY);",
        'process.stdout.write("LIVE_STDOUT_CHUNK\\n");',
        'process.stderr.write("LIVE_STDERR_CHUNK\\n");',
        "const deadline = Date.now() + 5000;",
        "while (!fs.existsSync(flagPath) && Date.now() < deadline) {",
        "  await new Promise((r) => setTimeout(r, 20));",
        "}",
        "await fsp.writeFile(",
        "  recordPath,",
        "  JSON.stringify({",
        "    flagSeen: fs.existsSync(flagPath),",
        "    cwd: process.cwd(),",
        "    argv: process.argv.slice(2),",
        "    stdinIsTTY,",
        "    stdinBytes,",
        "  }),",
        '  "utf8"',
        ");",
      ].join("\n"),
      "utf8"
    );

    const driverCode = [
      `import fs from "node:fs/promises";`,
      `import { installDependencies } from ${JSON.stringify(INSTALLER_URL)};`,
      `const result = await installDependencies(${JSON.stringify(targetDir)});`,
      `await fs.writeFile(${JSON.stringify(resultPath)}, JSON.stringify(result), "utf8");`,
    ].join("\n");

    let released = false;
    let sawLiveStdout = false;
    let sawLiveStderr = false;

    const runResult = await runModuleDriver(
      driverCode,
      buildSanitizedEnv({ npm_execpath: stubPath }),
      {
        onOutput: ({ stdout, stderr }) => {
          if (stdout.includes("LIVE_STDOUT_CHUNK")) {
            sawLiveStdout = true;
          }
          if (stderr.includes("LIVE_STDERR_CHUNK")) {
            sawLiveStderr = true;
          }
          if (sawLiveStdout && sawLiveStderr && !released) {
            released = true;
            fs.writeFile(flagPath, "go", "utf8").catch(() => {});
          }
        },
      }
    );

    assert.equal(runResult.code, 0, runResult.stderr);
    assert.equal(sawLiveStdout, true, "expected stdout before child exited");
    assert.equal(sawLiveStderr, true, "expected stderr before child exited");

    const installResult = JSON.parse(await fs.readFile(resultPath, "utf8"));
    assert.deepEqual(installResult, { ok: true });

    const record = JSON.parse(await fs.readFile(recordPath, "utf8"));
    assert.equal(record.flagSeen, true);
    assert.equal(path.resolve(record.cwd), path.resolve(targetDir));
    assert.deepEqual(record.argv, ["install"]);
    assert.equal(record.stdinIsTTY, false);
    assert.equal(record.stdinBytes, 0);
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("installDependencies supports output larger than execFile 1 MiB maxBuffer", async () => {
  const rootTemp = await createTestRunDir("rdk-install-large-");
  try {
    const targetDir = path.join(rootTemp, "app");
    const stubPath = path.join(rootTemp, "fake-large-npm.js");
    const resultPath = path.join(rootTemp, "result.json");

    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(
      stubPath,
      [
        'const stdoutChunk = "o".repeat(64 * 1024);',
        'const stderrChunk = "e".repeat(64 * 1024);',
        "for (let i = 0; i < 24; i += 1) {",
        "  process.stdout.write(stdoutChunk);",
        "}",
        "for (let i = 0; i < 8; i += 1) {",
        "  process.stderr.write(stderrChunk);",
        "}",
      ].join("\n"),
      "utf8"
    );

    const driverCode = [
      `import fs from "node:fs/promises";`,
      `import { installDependencies } from ${JSON.stringify(INSTALLER_URL)};`,
      `const result = await installDependencies(${JSON.stringify(targetDir)});`,
      `await fs.writeFile(${JSON.stringify(resultPath)}, JSON.stringify(result), "utf8");`,
    ].join("\n");

    const runResult = await runModuleDriver(
      driverCode,
      buildSanitizedEnv({ npm_execpath: stubPath }),
      { collectText: false }
    );

    assert.equal(runResult.code, 0);
    assert.equal(runResult.stdoutBytes, 24 * 64 * 1024);
    assert.equal(runResult.stderrBytes, 8 * 64 * 1024);

    const installResult = JSON.parse(await fs.readFile(resultPath, "utf8"));
    assert.deepEqual(installResult, { ok: true });
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("installDependencies handles non-zero exit codes and spawn errors cleanly", async () => {
  const rootTemp = await createTestRunDir("rdk-install-errors-");
  try {
    const targetDir = path.join(rootTemp, "app");
    const failStubPath = path.join(rootTemp, "fake-fail-npm.js");
    const failResultPath = path.join(rootTemp, "fail-result.json");
    const spawnErrResultPath = path.join(rootTemp, "spawn-err-result.json");

    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(
      failStubPath,
      [
        'process.stderr.write("npm ERR! simulated package conflict\\n");',
        "process.exit(1);",
      ].join("\n"),
      "utf8"
    );

    const failDriverCode = [
      `import fs from "node:fs/promises";`,
      `import { installDependencies } from ${JSON.stringify(INSTALLER_URL)};`,
      `const result = await installDependencies(${JSON.stringify(targetDir)});`,
      `await fs.writeFile(${JSON.stringify(failResultPath)}, JSON.stringify(result), "utf8");`,
    ].join("\n");

    const failRun = await runModuleDriver(
      failDriverCode,
      buildSanitizedEnv({ npm_execpath: failStubPath })
    );
    assert.equal(failRun.code, 0);
    assert.match(failRun.stderr, /simulated package conflict/);

    const failResult = JSON.parse(await fs.readFile(failResultPath, "utf8"));
    assert.equal(failResult.ok, false);
    assert.match(failResult.error, /exit code 1/);

    const missingDir = path.join(rootTemp, "does-not-exist");
    const spawnErrDriverCode = [
      `import fs from "node:fs/promises";`,
      `import { installDependencies } from ${JSON.stringify(INSTALLER_URL)};`,
      `const withExecPath = await installDependencies(${JSON.stringify(missingDir)});`,
      `delete process.env.npm_execpath;`,
      `const withoutExecPath = await installDependencies(${JSON.stringify(missingDir)});`,
      `await fs.writeFile(${JSON.stringify(spawnErrResultPath)}, JSON.stringify({ withExecPath, withoutExecPath }), "utf8");`,
    ].join("\n");

    const spawnErrRun = await runModuleDriver(
      spawnErrDriverCode,
      buildSanitizedEnv({ npm_execpath: failStubPath })
    );
    assert.equal(spawnErrRun.code, 0, spawnErrRun.stderr);

    const spawnErrResults = JSON.parse(
      await fs.readFile(spawnErrResultPath, "utf8")
    );
    assert.equal(spawnErrResults.withExecPath.ok, false);
    assert.match(spawnErrResults.withExecPath.error, /ENOENT/);
    assert.equal(spawnErrResults.withoutExecPath.ok, false);
    assert.match(spawnErrResults.withoutExecPath.error, /ENOENT/);
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("installDependencies fallback path invokes platform npm command cleanly when npm_execpath is unset", async () => {
  const rootTemp = await createTestRunDir("rdk-install-fallback-");
  try {
    const binDir = path.join(rootTemp, "bin");
    const targetDir = path.join(rootTemp, "app");
    const markerPath = path.join(rootTemp, "fallback-args.txt");
    const resultPath = path.join(rootTemp, "result.json");

    await fs.mkdir(binDir, { recursive: true });
    await fs.mkdir(targetDir, { recursive: true });

    if (process.platform === "win32") {
      await fs.writeFile(
        path.join(binDir, "npm.cmd"),
        [
          "@echo off",
          "echo FALLBACK_CMD_STDOUT",
          `echo %*>"${markerPath}"`,
          "exit /b 0",
        ].join("\r\n"),
        "utf8"
      );
    } else {
      const shPath = path.join(binDir, "npm");
      await fs.writeFile(
        shPath,
        [
          "#!/bin/sh",
          "echo FALLBACK_SH_STDOUT",
          `printf '%s' "$*" > "${markerPath}"`,
        ].join("\n"),
        "utf8"
      );
      await fs.chmod(shPath, 0o755);
    }

    const currentPath =
      process.env.PATH ?? process.env.Path ?? "";
    const driverCode = [
      `import fs from "node:fs/promises";`,
      `import { installDependencies } from ${JSON.stringify(INSTALLER_URL)};`,
      `const result = await installDependencies(${JSON.stringify(targetDir)});`,
      `await fs.writeFile(${JSON.stringify(resultPath)}, JSON.stringify(result), "utf8");`,
    ].join("\n");

    const runResult = await runModuleDriver(
      driverCode,
      buildSanitizedEnv({
        PATH: `${binDir}${path.delimiter}${currentPath}`,
      })
    );

    assert.equal(runResult.code, 0, runResult.stderr);
    assert.match(runResult.stdout, /FALLBACK_(CMD|SH)_STDOUT/);

    const installResult = JSON.parse(await fs.readFile(resultPath, "utf8"));
    assert.deepEqual(installResult, { ok: true });

    const recordedArgs = (await fs.readFile(markerPath, "utf8")).trim();
    assert.equal(recordedArgs, "install");
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("backend, frontend, and fullstack create commands stream default installs sequentially and preserve files on failure", async () => {
  const rootTemp = await createTestRunDir("rdk-install-flows-");
  try {
    const stubPath = path.join(rootTemp, "fake-flow-npm.js");
    const logPath = path.join(rootTemp, "install-order.json");
    const summaryPath = path.join(rootTemp, "summary.json");

    await fs.writeFile(
      stubPath,
      [
        'import fs from "node:fs/promises";',
        `const logPath = ${JSON.stringify(logPath)};`,
        "let entries = [];",
        "try {",
        '  entries = JSON.parse(await fs.readFile(logPath, "utf8"));',
        "} catch {}",
        "const cwd = process.cwd();",
        "entries.push({ cwd, args: process.argv.slice(2) });",
        'await fs.writeFile(logPath, JSON.stringify(entries), "utf8");',
        'process.stdout.write(`INSTALL_LOG:${cwd}\\n`);',
        'if (cwd.includes("fail-server") && cwd.endsWith("server")) {',
        '  process.stderr.write("SERVER_INSTALL_BOOM\\n");',
        "  process.exit(1);",
        "}",
      ].join("\n"),
      "utf8"
    );

    const driverCode = [
      `import fs from "node:fs/promises";`,
      `import path from "node:path";`,
      `import { PassThrough } from "node:stream";`,
      `import { handleCreateCommand } from ${JSON.stringify(CREATE_URL)};`,
      `import { createLogger } from ${JSON.stringify(LOGGER_URL)};`,
      `const root = ${JSON.stringify(rootTemp)};`,
      "function makeMemLogger() {",
      "  const out = [];",
      "  const err = [];",
      "  const stdout = new PassThrough();",
      "  const stderr = new PassThrough();",
      '  stdout.on("data", (c) => out.push(c.toString("utf8")));',
      '  stderr.on("data", (c) => err.push(c.toString("utf8")));',
      "  return {",
      "    logger: createLogger({ stdout, stderr }),",
      '    out: () => out.join(""),',
      '    err: () => err.join(""),',
      "  };",
      "}",
      "const bLog = makeMemLogger();",
      'const backendCode = await handleCreateCommand(["backend", "my-api"], {',
      "  flags: { yes: true, skipInstall: false },",
      "  cwd: root,",
      "  logger: bLog.logger,",
      "});",
      "const fLog = makeMemLogger();",
      'const frontendCode = await handleCreateCommand(["frontend", "my-web"], {',
      "  flags: { yes: true, skipInstall: false },",
      "  cwd: root,",
      "  logger: fLog.logger,",
      "});",
      "const fsLog = makeMemLogger();",
      'const fullstackCode = await handleCreateCommand(["fullstack", "my-full"], {',
      "  flags: { yes: true, skipInstall: false },",
      "  cwd: root,",
      "  logger: fsLog.logger,",
      "});",
      "const failLog = makeMemLogger();",
      'const fullstackFailCode = await handleCreateCommand(["fullstack", "fail-server"], {',
      "  flags: { yes: true, skipInstall: false },",
      "  cwd: root,",
      "  logger: failLog.logger,",
      "});",
      "const preservedExists = await fs",
      '  .stat(path.join(root, "fail-server/client/package.json"))',
      "  .then((s) => s.isFile())",
      "  .catch(() => false);",
      `await fs.writeFile(`,
      `  ${JSON.stringify(summaryPath)},`,
      "  JSON.stringify({",
      "    backendCode,",
      "    frontendCode,",
      "    fullstackCode,",
      "    fullstackFailCode,",
      "    preservedExists,",
      "    failStderr: failLog.err(),",
      "  }),",
      '  "utf8"',
      ");",
    ].join("\n");

    const runResult = await runModuleDriver(
      driverCode,
      buildSanitizedEnv({ npm_execpath: stubPath })
    );

    assert.equal(runResult.code, 0, runResult.stderr);
    assert.match(runResult.stderr, /SERVER_INSTALL_BOOM/);

    const summary = JSON.parse(await fs.readFile(summaryPath, "utf8"));
    assert.equal(summary.backendCode, 0);
    assert.equal(summary.frontendCode, 0);
    assert.equal(summary.fullstackCode, 0);
    assert.equal(summary.fullstackFailCode, 1);
    assert.equal(summary.preservedExists, true);
    assert.match(summary.failStderr, /Project files were preserved/);
    assert.match(summary.failStderr, /npm --prefix server install/);

    const recorded = JSON.parse(await fs.readFile(logPath, "utf8"));
    assert.deepEqual(
      recorded.map((entry) => [
        path.relative(rootTemp, entry.cwd).replace(/\\/g, "/"),
        entry.args,
      ]),
      [
        ["my-api", ["install"]],
        ["my-web", ["install"]],
        ["my-full/server", ["install"]],
        ["my-full/client", ["install"]],
        ["fail-server/server", ["install"]],
      ]
    );
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

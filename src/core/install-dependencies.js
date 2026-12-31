import { spawn } from "node:child_process";

/**
 * Resolve the npm executable and fixed arguments without unsafe shell interpolation.
 *
 * @returns {{ command: string, args: string[] }}
 */
function resolveNpmInstallCommand() {
  const npmExecPath = process.env.npm_execpath;
  if (npmExecPath && npmExecPath.toLowerCase().endsWith(".js")) {
    return {
      command: process.execPath,
      args: [npmExecPath, "install"],
    };
  }

  if (process.platform === "win32") {
    // Fixed constant command string avoids CVE-2024-27980 EINVAL on .cmd shims with zero interpolation.
    return {
      command: process.env.ComSpec || "cmd.exe",
      args: ["/d", "/s", "/c", "npm install"],
    };
  }

  return {
    command: "npm",
    args: ["install"],
  };
}

/**
 * Run `npm install` via spawn so stdout and stderr stream directly to the terminal.
 *
 * @param {string} targetDir
 * @returns {Promise<void>}
 */
function defaultNpmInstallRunner(targetDir) {
  const { command, args } = resolveNpmInstallCommand();
  const stdinMode = process.stdin?.isTTY ? "inherit" : "ignore";

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: targetDir,
      stdio: [stdinMode, "inherit", "inherit"],
    });

    let settled = false;

    child.once("error", (error) => {
      if (settled) {
        return;
      }
      settled = true;
      reject(error);
    });

    child.once("close", (code, signal) => {
      if (settled) {
        return;
      }
      settled = true;
      if (code === 0) {
        resolve();
        return;
      }
      if (signal) {
        reject(new Error(`npm install terminated with signal ${signal}`));
        return;
      }
      reject(
        new Error(`npm install failed with exit code ${code ?? "unknown"}`)
      );
    });
  });
}

/**
 * Install dependencies inside targetDir using npm.
 *
 * @param {string} targetDir
 * @param {{ runner?: (targetDir: string) => Promise<void> }} [options]
 * @returns {Promise<{ ok: true } | { ok: false, error: string }>}
 */
export async function installDependencies(targetDir, options = {}) {
  const runner = options.runner ?? defaultNpmInstallRunner;

  try {
    await runner(targetDir);
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: message };
  }
}

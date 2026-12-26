import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

async function defaultNpmInstallRunner(targetDir) {
  const npmExecPath = process.env.npm_execpath;
  if (npmExecPath && npmExecPath.toLowerCase().endsWith(".js")) {
    await execFileAsync(process.execPath, [npmExecPath, "install"], {
      cwd: targetDir,
    });
    return;
  }

  if (process.platform === "win32") {
    // Fixed constant command string avoids CVE-2024-27980 EINVAL on .cmd shims with zero interpolation.
    await execFileAsync(
      process.env.ComSpec || "cmd.exe",
      ["/d", "/s", "/c", "npm install"],
      { cwd: targetDir }
    );
    return;
  }

  await execFileAsync("npm", ["install"], { cwd: targetDir });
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

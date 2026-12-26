/**
 * Create a structured CLI logger writing to stdout and stderr streams.
 *
 * @param {{ stdout?: { write: (chunk: string) => unknown }, stderr?: { write: (chunk: string) => unknown } }} [io]
 */
export function createLogger(io = {}) {
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;

  return {
    plain(message = "") {
      stdout.write(`${message}\n`);
    },

    info(message) {
      stdout.write(`[info] ${message}\n`);
    },

    success(message) {
      stdout.write(`[ok] ${message}\n`);
    },

    warn(message) {
      stderr.write(`[warn] ${message}\n`);
    },

    error(message, hint = "") {
      stderr.write(`Error: ${message}\n`);
      if (hint) {
        stderr.write(`Hint: ${hint}\n`);
      }
    },
  };
}

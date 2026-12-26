/**
 * Operational CLI error with a user-facing message, optional hint, and exit code.
 */
export class CliError extends Error {
  /**
   * @param {string} message
   * @param {{ hint?: string, exitCode?: number }} [options]
   */
  constructor(message, options = {}) {
    super(message);
    this.name = "CliError";
    this.hint = options.hint ?? "";
    this.exitCode = options.exitCode ?? 1;
  }
}

import path from "node:path";

const TEMPLATED_BASENAMES = new Set([
  "package.json.tmpl",
  "env.tmpl",
  ".env.example",
  "README.md",
]);

/**
 * Determine whether a template file requires placeholder substitution.
 *
 * @param {string} templateRelativePath
 * @returns {boolean}
 */
export function shouldRenderTemplate(templateRelativePath) {
  return TEMPLATED_BASENAMES.has(path.posix.basename(templateRelativePath));
}

/**
 * Map a template-relative path to its final output path inside the generated project.
 *
 * @param {string} templateRelativePath
 * @returns {string}
 */
export function resolveTargetRelativePath(templateRelativePath) {
  if (templateRelativePath === "package.json.tmpl") {
    return "package.json";
  }
  if (templateRelativePath === "env.tmpl") {
    return ".env";
  }

  return templateRelativePath;
}

/**
 * Replace {{key}} template variables with explicit string values.
 *
 * @param {string} content
 * @param {Record<string, string>} [variables]
 * @returns {string}
 */
export function renderTemplate(content, variables = {}) {
  return content.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (match, key) => {
    if (Object.hasOwn(variables, key)) {
      return String(variables[key]);
    }
    return match;
  });
}

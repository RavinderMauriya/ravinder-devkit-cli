import { fileURLToPath } from "node:url";
import {
  formatJsonPropertyBlock,
  getFrontendTemplateConfig,
} from "../config/package-options.js";
import { generateProjectFromTemplate } from "../core/copy-template.js";
import { validateFrontendOptions } from "../core/validate-options.js";

function buildOptionalSummary({ styling, state, router, axios }) {
  const selected = [];
  if (styling === "tailwind") {
    selected.push("Tailwind CSS");
  }
  if (state === "redux") {
    selected.push("Redux Toolkit");
  }
  if (router) {
    selected.push("React Router");
  }
  if (axios) {
    selected.push("Axios");
  }
  return selected.length > 0
    ? selected.join(", ")
    : "Core React + Vite";
}

function buildOptionalNotes({ architecture, language, styling, state, router, axios }) {
  const isTs = language === "typescript";
  const jsExt = isTs ? "ts" : "js";
  const jsxExt = isTs ? "tsx" : "jsx";
  const isModular = architecture === "modular";

  const lines = [];
  if (styling === "tailwind") {
    lines.push(
      "- **Tailwind CSS:** Configured via `@tailwindcss/vite` in `vite.config.js` and loaded in `src/index.css`."
    );
  }
  if (state === "redux") {
    const storeFile = isModular
      ? `src/shared/store.${jsExt}`
      : `src/store/store.${jsExt}`;
    const sliceFile = isModular
      ? `src/modules/counter/counterSlice.${jsExt}`
      : `src/store/counterSlice.${jsExt}`;
    const readerFile = router
      ? isModular
        ? `src/shared/Navbar.${jsxExt}`
        : `src/components/Navbar.${jsxExt}`
      : `src/App.${jsxExt}`;
    const dispatcherFile = isModular
      ? `src/modules/counter/Counter.${jsxExt}`
      : `src/pages/Home.${jsxExt}`;
    lines.push(
      `- **Redux Toolkit:** Store in \`${storeFile}\` with slice \`${sliceFile}\`, provided in \`src/main.${jsxExt}\` and shared across \`${readerFile}\` and \`${dispatcherFile}\`.`
    );
  }
  if (router) {
    lines.push(
      isModular
        ? `- **React Router:** Routes in \`src/routes/AppRoutes.${jsxExt}\`, shared layout in \`src/shared/MainLayout.${jsxExt}\`, navigation in \`src/shared/Navbar.${jsxExt}\`, and \`src/modules/about/About.${jsxExt}\`.`
        : `- **React Router:** Routes in \`src/routes/AppRoutes.${jsxExt}\`, layout in \`src/layouts/MainLayout.${jsxExt}\`, navigation in \`src/components/Navbar.${jsxExt}\`, and \`src/pages/About.${jsxExt}\`.`
    );
  }
  if (axios) {
    lines.push(
      isModular
        ? `- **Axios:** Client in \`src/shared/api.${jsExt}\` configured with \`VITE_API_BASE_URL\` (\`.env\`), wired to \`src/modules/health/HealthCheck.${jsxExt}\`.`
        : `- **Axios:** Client in \`src/services/api.${jsExt}\` configured with \`VITE_API_BASE_URL\` (\`.env\`), wired to the health check action in \`src/pages/Home.${jsxExt}\`.`
    );
  }
  if (lines.length === 0) {
    return "";
  }
  return `\n## Optional Integrations\n\n${lines.join("\n")}\n`;
}

function buildMainVariables({ architecture, language, router, state }) {
  const isTs = language === "typescript";
  const jsExt = isTs ? "ts" : "js";
  const indent = isTs ? "      " : "    ";

  const importLines = [];
  if (router) {
    importLines.push('import { BrowserRouter } from "react-router-dom";');
  }
  if (state === "redux") {
    importLines.push('import { Provider } from "react-redux";');
  }

  const storePath =
    architecture === "modular" ? "./shared/store" : "./store/store";

  let mountLines = ["<App />"];
  if (router) {
    mountLines = [
      "<BrowserRouter>",
      ...mountLines.map((line) => `  ${line}`),
      "</BrowserRouter>",
    ];
  }
  if (state === "redux") {
    mountLines = [
      "<Provider store={store}>",
      ...mountLines.map((line) => `  ${line}`),
      "</Provider>",
    ];
  }

  return {
    mainImports: importLines.length > 0 ? `\n${importLines.join("\n")}` : "",
    storeImport:
      state === "redux"
        ? `\nimport { store } from "${storePath}.${jsExt}";`
        : "",
    appMount: mountLines.map((line) => `\n${indent}${line}`).join(""),
  };
}

function buildCounterVariables({ architecture, language, state }) {
  const isTs = language === "typescript";
  const jsExt = isTs ? "ts" : "js";
  const isModular = architecture === "modular";

  if (state !== "redux") {
    return {
      homeCoreImports: 'import { useState } from "react";',
      counterCoreImports: 'import { useState } from "react";',
      homeAxiosReduxImports: "",
      counterHook: isTs
        ? "const [count, setCount] = useState<number>(0);"
        : "const [count, setCount] = useState(0);",
      counterButtons: [
        '        <button type="button" onClick={() => setCount((c) => c + 1)}>',
        "          Count: {count}",
        "        </button>",
      ].join("\n"),
    };
  }

  const storeImportPath = isModular ? "../../shared/store" : "../store/store";
  const sliceImportPath = isModular ? "./counterSlice" : "../store/counterSlice";
  const reduxImports = [
    'import { useDispatch, useSelector } from "react-redux";',
    `import { increment, reset } from "${sliceImportPath}.${jsExt}";`,
    ...(isTs
      ? [`import type { AppDispatch, RootState } from "${storeImportPath}.ts";`]
      : []),
  ].join("\n");

  return {
    homeCoreImports: reduxImports,
    counterCoreImports: reduxImports,
    homeAxiosReduxImports: `\n${reduxImports}`,
    counterHook: isTs
      ? "const count = useSelector((state: RootState) => state.counter.value);\n  const dispatch = useDispatch<AppDispatch>();"
      : "const count = useSelector((state) => state.counter.value);\n  const dispatch = useDispatch();",
    counterButtons: [
      '        <button type="button" onClick={() => dispatch(increment())}>',
      "          Count: {count}",
      "        </button>",
      '        <button type="button" onClick={() => dispatch(reset())}>',
      "          Reset",
      "        </button>",
    ].join("\n"),
  };
}

function buildAppVariables({ architecture, language, state }) {
  const isTs = language === "typescript";
  const jsxExt = isTs ? "tsx" : "jsx";
  const stateParam = isTs ? "state: RootState" : "state";

  if (state !== "redux") {
    return {
      mvcAppImports: `import Home from "./pages/Home.${jsxExt}";`,
      mvcAppRender: "\n  return <Home />;",
      appReduxImports: "",
      appReduxHook: "",
      appReduxStatus: "",
    };
  }

  const mvcImports = [
    'import { useSelector } from "react-redux";',
    `import Home from "./pages/Home.${jsxExt}";`,
    ...(isTs ? ['import type { RootState } from "./store/store.ts";'] : []),
  ].join("\n");

  const mvcRender = [
    "",
    `  const count = useSelector((${stateParam}) => state.counter.value);`,
    "",
    "  return (",
    "    <>",
    '      <header className="navbar">',
    "        <strong>RDK App</strong>",
    '        <span aria-live="polite">Count: {count}</span>',
    "      </header>",
    "      <Home />",
    "    </>",
    "  );",
  ].join("\n");

  const modularImports = [
    "",
    'import { useSelector } from "react-redux";',
    ...(isTs ? ['import type { RootState } from "./shared/store.ts";'] : []),
  ].join("\n");

  return {
    mvcAppImports: mvcImports,
    mvcAppRender: mvcRender,
    appReduxImports: architecture === "modular" ? modularImports : "",
    appReduxHook: `\n  const count = useSelector((${stateParam}) => state.counter.value);`,
    appReduxStatus:
      '\n      <p className="status" aria-live="polite">Store count: {count}</p>',
  };
}

function buildNavbarVariables({ architecture, language, state }) {
  if (state !== "redux") {
    return {
      navbarStoreImports: "",
      navbarCountHook: "",
      navbarCountBadge: "",
    };
  }

  const isTs = language === "typescript";
  const stateParam = isTs ? "state: RootState" : "state";
  const storeImportPath =
    architecture === "modular" ? "./store.ts" : "../store/store.ts";

  const storeImports = [
    "",
    'import { useSelector } from "react-redux";',
    ...(isTs ? [`import type { RootState } from "${storeImportPath}";`] : []),
  ].join("\n");

  return {
    navbarStoreImports: storeImports,
    navbarCountHook: `\n  const count = useSelector((${stateParam}) => state.counter.value);`,
    navbarCountBadge: '\n      <span aria-live="polite">Count: {count}</span>',
  };
}

function buildIndexCss({ architecture, styling }) {
  const isModular = architecture === "modular";

  if (styling === "tailwind") {
    const featureRule = isModular ? "\n  .feature { @apply mt-6; }" : "";
    const actionsMargin = isModular ? "mt-4" : "mt-5";
    return [
      '@import "tailwindcss";',
      "",
      "@layer base {",
      "  body {",
      "    @apply m-0 bg-slate-50 font-sans text-slate-900 antialiased;",
      "  }",
      "",
      "  h1 {",
      "    @apply text-[2rem] leading-normal font-bold;",
      "  }",
      "",
      "  h2 {",
      "    @apply text-2xl leading-normal font-bold;",
      "  }",
      "",
      "  button {",
      "    @apply cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-2 font-medium hover:bg-slate-100 disabled:cursor-wait disabled:opacity-60;",
      "  }",
      "}",
      "",
      "@layer components {",
      "  .app-container { @apply mx-auto max-w-3xl px-5 py-10; }",
      "  .navbar { @apply flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5; }",
      "  .navbar nav { @apply flex gap-4; }",
      "  .navbar a { @apply font-medium text-slate-600 no-underline; }",
      `  .navbar a.active { @apply text-slate-900 underline; }${featureRule}`,
      `  .actions { @apply ${actionsMargin} flex gap-3; }`,
      "  .status { @apply mt-4 text-slate-700; }",
      "  .status-error { @apply text-red-700; }",
      "}",
    ].join("\n");
  }

  return [
    ":root {",
    '  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;',
    "  line-height: 1.5;",
    "  color: #0f172a;",
    "  background: #f8fafc;",
    "}",
    "",
    "* { box-sizing: border-box; }",
    "body { margin: 0; }",
    "",
    ".container {",
    "  max-width: 720px;",
    "  margin: 0 auto;",
    "  padding: 2.5rem 1.25rem;",
    "}",
    "",
    ".navbar {",
    "  display: flex;",
    "  align-items: center;",
    "  justify-content: space-between;",
    "  padding: 0.9rem 1.25rem;",
    "  border-bottom: 1px solid #e2e8f0;",
    "  background: #ffffff;",
    "}",
    "",
    ".navbar nav { display: flex; gap: 1rem; }",
    ".navbar a { color: #334155; text-decoration: none; font-weight: 500; }",
    ".navbar a.active { color: #0f172a; text-decoration: underline; }",
    "",
    ...(isModular
      ? [".feature { margin-top: 1.5rem; }", ".actions { display: flex; gap: 0.75rem; margin-top: 1rem; }"]
      : [".actions { display: flex; gap: 0.75rem; margin-top: 1.25rem; }"]),
    "",
    "button {",
    "  padding: 0.55rem 1rem;",
    "  border: 1px solid #cbd5e1;",
    "  border-radius: 6px;",
    "  background: #ffffff;",
    "  font: inherit;",
    "  cursor: pointer;",
    "}",
    "",
    "button:hover:not(:disabled) { background: #f1f5f9; }",
    "button:disabled { opacity: 0.6; cursor: wait; }",
    "",
    ".status { margin-top: 1rem; color: #334155; }",
    ".status-error { color: #b91c1c; }",
  ].join("\n");
}

/**
 * Resolve validated React + Vite frontend template directories and rendering variables.
 *
 * @param {{ projectName: string, packageName?: string, architecture?: string, language?: string, styling?: string, state?: string, router?: boolean, axios?: boolean }} options
 * @returns {{ templateDir: string, extraTemplateDirs: string[], variables: Record<string, string>, templateConfig: ReturnType<typeof getFrontendTemplateConfig> }}
 */
export function buildFrontendTemplateSource({
  projectName,
  packageName = projectName,
  architecture = "mvc",
  language = "javascript",
  styling = "plain",
  state = "none",
  router = false,
  axios = false,
}) {
  const validatedOptions = validateFrontendOptions({
    architecture,
    language,
    styling,
    state,
    router,
    axios,
  });
  const templateConfig = getFrontendTemplateConfig(validatedOptions);

  const templateDir = fileURLToPath(
    new URL(`../templates/${templateConfig.templateSubdir}`, import.meta.url)
  );
  const extraTemplateDirs = templateConfig.optionSubdirs.map((subdir) =>
    fileURLToPath(new URL(`../templates/${subdir}`, import.meta.url))
  );

  const isTailwind = validatedOptions.styling === "tailwind";

  const variables = {
    projectName: packageName,
    nodeEngine: templateConfig.nodeEngine,
    scriptsJson: formatJsonPropertyBlock(templateConfig.scripts),
    dependenciesJson: formatJsonPropertyBlock(templateConfig.dependencies),
    devDependenciesJson: formatJsonPropertyBlock(
      templateConfig.devDependencies
    ),
    reactVersion: templateConfig.dependencies.react,
    viteVersion: templateConfig.devDependencies.vite,
    ...(templateConfig.devDependencies.typescript
      ? { typescriptVersion: templateConfig.devDependencies.typescript }
      : {}),
    ...(validatedOptions.axios
      ? { envVariables: "VITE_API_BASE_URL=http://localhost:5000/api" }
      : {}),
    viteConfigImports: isTailwind
      ? 'import react from "@vitejs/plugin-react";\nimport tailwindcss from "@tailwindcss/vite";'
      : 'import react from "@vitejs/plugin-react";',
    viteConfigPlugins: isTailwind ? "[react(), tailwindcss()]" : "[react()]",
    containerClass: isTailwind ? "app-container" : "container",
    indexCss: buildIndexCss(validatedOptions),
    optionalSummary: buildOptionalSummary(validatedOptions),
    optionalNotes: buildOptionalNotes(validatedOptions),
    ...buildMainVariables(validatedOptions),
    ...buildCounterVariables(validatedOptions),
    ...buildAppVariables(validatedOptions),
    ...buildNavbarVariables(validatedOptions),
  };

  return {
    templateDir,
    extraTemplateDirs,
    variables,
    templateConfig,
  };
}

/**
 * Generate a React + Vite frontend project (MVC or Modular) from validated configuration.
 *
 * @param {{ projectName: string, architecture?: string, language?: string, styling?: string, state?: string, router?: boolean, axios?: boolean, cwd?: string, _testHooks?: Parameters<typeof generateProjectFromTemplate>[0]["_testHooks"] }} options
 * @returns {Promise<{ projectName: string, targetDir: string, files: string[], templateConfig: ReturnType<typeof getFrontendTemplateConfig> }>}
 */
export async function generateFrontendProject({
  projectName,
  architecture = "mvc",
  language = "javascript",
  styling = "plain",
  state = "none",
  router = false,
  axios = false,
  cwd = process.cwd(),
  _testHooks,
}) {
  const source = buildFrontendTemplateSource({
    projectName,
    architecture,
    language,
    styling,
    state,
    router,
    axios,
  });

  const result = await generateProjectFromTemplate({
    templateDir: source.templateDir,
    extraTemplateDirs: source.extraTemplateDirs,
    baseDir: cwd,
    projectName,
    variables: source.variables,
    _testHooks,
  });

  return {
    projectName,
    targetDir: result.targetDir,
    files: result.files,
    templateConfig: source.templateConfig,
  };
}

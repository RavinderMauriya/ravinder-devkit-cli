import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { PassThrough } from "node:stream";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { handleCreateCommand } from "../src/commands/create.js";
import { compatibility } from "../src/config/compatibility.js";
import { getFrontendTemplateConfig } from "../src/config/package-options.js";
import {
  renderTemplate,
  resolveTargetRelativePath,
  shouldRenderTemplate,
} from "../src/core/render-template.js";
import { generateFrontendProject } from "../src/generators/frontend.generator.js";
import { promptFrontendOptions } from "../src/prompts/frontend.prompts.js";
import { CliError } from "../src/utils/errors.js";
import { createLogger } from "../src/utils/logger.js";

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

const CORE_FRONTEND_FILES = [
  ".gitignore",
  "index.html",
  "package.json",
  "README.md",
  "src/App.jsx",
  "src/index.css",
  "src/main.jsx",
  "src/pages/Home.jsx",
  "vite.config.js",
].sort();

const ROUTER_EXTRA_FILES = [
  "src/components/Navbar.jsx",
  "src/layouts/MainLayout.jsx",
  "src/pages/About.jsx",
  "src/routes/AppRoutes.jsx",
];

const AXIOS_EXTRA_FILES = [".env", ".env.example", "src/services/api.js"];

const CORE_TS_FRONTEND_FILES = [
  ".gitignore",
  "index.html",
  "package.json",
  "README.md",
  "src/App.tsx",
  "src/index.css",
  "src/main.tsx",
  "src/pages/Home.tsx",
  "tsconfig.json",
  "vite.config.js",
].sort();

const TS_ROUTER_EXTRA_FILES = [
  "src/components/Navbar.tsx",
  "src/layouts/MainLayout.tsx",
  "src/pages/About.tsx",
  "src/routes/AppRoutes.tsx",
];

const TS_AXIOS_EXTRA_FILES = [
  ".env",
  ".env.example",
  "src/services/api.ts",
  "src/vite-env.d.ts",
];

async function assertAbsent(targetDir, relativePaths) {
  for (const relPath of relativePaths) {
    await assert.rejects(
      () => fs.stat(path.join(targetDir, relPath)),
      { code: "ENOENT" },
      `Expected ${relPath} to be absent`
    );
  }
}

test("renderTemplate maps .tmpl frontend files cleanly", () => {
  assert.equal(shouldRenderTemplate("index.html.tmpl"), true);
  assert.equal(resolveTargetRelativePath("index.html.tmpl"), "index.html");
  assert.equal(
    renderTemplate("<title>{{projectName}}</title>", { projectName: "my-ui" }),
    "<title>my-ui</title>"
  );
});

test("getFrontendTemplateConfig resolves dependencies across all four Router/Axios combinations", () => {
  const core = getFrontendTemplateConfig();
  assert.equal(core.architecture, "mvc");
  assert.equal(core.language, "javascript");
  assert.equal(core.router, false);
  assert.equal(core.axios, false);
  assert.equal(core.nodeEngine, compatibility.node.frontendVite8Minimum);
  assert.deepEqual(core.optionSubdirs, []);
  assert.deepEqual(core.dependencies, {
    react: compatibility.packages.react.version,
    "react-dom": compatibility.packages.reactDom.version,
  });
  assert.deepEqual(core.devDependencies, {
    "@vitejs/plugin-react": compatibility.packages.vitejsPluginReact.version,
    vite: compatibility.packages.vite.version,
  });
  assert.deepEqual(core.scripts, {
    dev: "vite",
    build: "vite build",
    preview: "vite preview",
  });

  const routerOnly = getFrontendTemplateConfig({ router: true });
  assert.deepEqual(routerOnly.optionSubdirs, ["frontend/mvc/js-router"]);
  assert.deepEqual(routerOnly.dependencies, {
    react: compatibility.packages.react.version,
    "react-dom": compatibility.packages.reactDom.version,
    "react-router-dom": compatibility.packages.reactRouterDom.version,
  });

  const axiosOnly = getFrontendTemplateConfig({ axios: true });
  assert.deepEqual(axiosOnly.optionSubdirs, ["frontend/mvc/js-axios"]);
  assert.deepEqual(axiosOnly.dependencies, {
    axios: compatibility.packages.axios.version,
    react: compatibility.packages.react.version,
    "react-dom": compatibility.packages.reactDom.version,
  });

  const both = getFrontendTemplateConfig({ router: true, axios: true });
  assert.deepEqual(both.optionSubdirs, [
    "frontend/mvc/js-router",
    "frontend/mvc/js-axios",
  ]);
  assert.deepEqual(both.dependencies, {
    axios: compatibility.packages.axios.version,
    react: compatibility.packages.react.version,
    "react-dom": compatibility.packages.reactDom.version,
    "react-router-dom": compatibility.packages.reactRouterDom.version,
  });

  const tsCore = getFrontendTemplateConfig({ language: "typescript" });
  assert.equal(tsCore.language, "typescript");
  assert.equal(tsCore.templateSubdir, "frontend/mvc/ts");
  assert.deepEqual(tsCore.optionSubdirs, []);
  assert.deepEqual(tsCore.scripts, {
    dev: "vite",
    typecheck: "tsc --noEmit",
    build: "tsc --noEmit && vite build",
    preview: "vite preview",
  });
  assert.deepEqual(tsCore.devDependencies, {
    "@types/react": compatibility.packages.typesReact.version,
    "@types/react-dom": compatibility.packages.typesReactDom.version,
    "@vitejs/plugin-react": compatibility.packages.vitejsPluginReact.version,
    typescript: compatibility.packages.typescript.version,
    vite: compatibility.packages.vite.version,
  });

  const tsBoth = getFrontendTemplateConfig({
    language: "typescript",
    router: true,
    axios: true,
  });
  assert.deepEqual(tsBoth.optionSubdirs, [
    "frontend/mvc/ts-router",
    "frontend/mvc/ts-axios",
  ]);
  assert.deepEqual(tsBoth.dependencies, {
    axios: compatibility.packages.axios.version,
    react: compatibility.packages.react.version,
    "react-dom": compatibility.packages.reactDom.version,
    "react-router-dom": compatibility.packages.reactRouterDom.version,
  });

  const modCore = getFrontendTemplateConfig({ architecture: "modular" });
  assert.equal(modCore.architecture, "modular");
  assert.equal(modCore.styling, "plain");
  assert.equal(modCore.templateSubdir, "frontend/modular/js");
  assert.deepEqual(modCore.optionSubdirs, []);

  const twModTsFull = getFrontendTemplateConfig({
    architecture: "modular",
    language: "typescript",
    styling: "tailwind",
    router: true,
    axios: true,
  });
  assert.equal(twModTsFull.styling, "tailwind");
  assert.deepEqual(twModTsFull.devDependencies, {
    "@tailwindcss/vite": compatibility.packages.tailwindcssVite.version,
    "@types/react": compatibility.packages.typesReact.version,
    "@types/react-dom": compatibility.packages.typesReactDom.version,
    "@vitejs/plugin-react": compatibility.packages.vitejsPluginReact.version,
    tailwindcss: compatibility.packages.tailwindcss.version,
    typescript: compatibility.packages.typescript.version,
    vite: compatibility.packages.vite.version,
  });

  const modTsFull = getFrontendTemplateConfig({
    architecture: "modular",
    language: "typescript",
    router: true,
    axios: true,
  });
  assert.equal(modTsFull.templateSubdir, "frontend/modular/ts");
  assert.deepEqual(modTsFull.optionSubdirs, [
    "frontend/modular/ts-axios",
    "frontend/modular/ts-router",
    "frontend/modular/ts-router-axios",
  ]);
  assert.deepEqual(modTsFull.dependencies, tsBoth.dependencies);
  assert.deepEqual(modTsFull.scripts, tsCore.scripts);

  for (const invalid of [
    null,
    [],
    { architecture: "hexagonal" },
    { language: "python" },
    { styling: "bootstrap" },
    { router: "yes" },
    { axios: 0 },
  ]) {
    assert.throws(() => getFrontendTemplateConfig(invalid), CliError);
  }
});

test("generateFrontendProject generates all four JavaScript Router/Axios combinations cleanly", async () => {
  const rootTemp = await createTestRunDir("rdk-frontend-matrix-");
  try {
    const cases = [
      {
        name: "ui-core",
        router: false,
        axios: false,
        expectedFiles: CORE_FRONTEND_FILES,
      },
      {
        name: "ui-router",
        router: true,
        axios: false,
        expectedFiles: [...CORE_FRONTEND_FILES, ...ROUTER_EXTRA_FILES].sort(),
      },
      {
        name: "ui-axios",
        router: false,
        axios: true,
        expectedFiles: [...CORE_FRONTEND_FILES, ...AXIOS_EXTRA_FILES].sort(),
      },
      {
        name: "ui-full",
        router: true,
        axios: true,
        expectedFiles: [
          ...CORE_FRONTEND_FILES,
          ...ROUTER_EXTRA_FILES,
          ...AXIOS_EXTRA_FILES,
        ].sort(),
      },
    ];

    for (const item of cases) {
      const result = await generateFrontendProject({
        projectName: item.name,
        router: item.router,
        axios: item.axios,
        cwd: rootTemp,
      });

      assert.deepEqual([...result.files].sort(), item.expectedFiles);
      assert.equal(
        result.files.some((f) => /\.(ts|tsx)$/.test(f)),
        false
      );

      // No artificial MVC folders or TypeScript configs anywhere in JS output.
      await assertAbsent(result.targetDir, [
        "src/controllers",
        "src/models",
        "src/hooks",
        "tsconfig.json",
        "tsconfig.app.json",
        "tsconfig.node.json",
        "vite.config.ts",
      ]);

      const pkg = JSON.parse(
        await fs.readFile(path.join(result.targetDir, "package.json"), "utf8")
      );
      assert.equal(pkg.name, item.name);
      assert.equal(pkg.private, true);
      assert.equal(pkg.type, "module");
      assert.equal(pkg.engines.node, compatibility.node.frontendVite8Minimum);
      assert.deepEqual(pkg.scripts, {
        dev: "vite",
        build: "vite build",
        preview: "vite preview",
      });
      assert.equal(Object.hasOwn(pkg.devDependencies, "typescript"), false);
      assert.equal(Object.hasOwn(pkg.devDependencies, "@types/react"), false);
      assert.equal(Object.hasOwn(pkg.devDependencies, "@types/node"), false);
      assert.equal(pkg.dependencies.react, compatibility.packages.react.version);
      assert.equal(
        pkg.dependencies["react-dom"],
        compatibility.packages.reactDom.version
      );
      assert.equal(
        Object.hasOwn(pkg.dependencies, "react-router-dom"),
        item.router
      );
      assert.equal(Object.hasOwn(pkg.dependencies, "axios"), item.axios);
      assert.equal(Object.hasOwn(pkg.dependencies, "rdk"), false);
      assert.equal(
        Object.hasOwn(pkg.dependencies, "ravinder-devkit-cli"),
        false
      );

      const indexHtml = await fs.readFile(
        path.join(result.targetDir, "index.html"),
        "utf8"
      );
      assert.match(indexHtml, new RegExp(`<title>${item.name}</title>`));
      assert.match(indexHtml, /\/src\/main\.jsx/);

      const mainJsx = await fs.readFile(
        path.join(result.targetDir, "src/main.jsx"),
        "utf8"
      );
      const appJsx = await fs.readFile(
        path.join(result.targetDir, "src/App.jsx"),
        "utf8"
      );
      const homeJsx = await fs.readFile(
        path.join(result.targetDir, "src/pages/Home.jsx"),
        "utf8"
      );
      assert.match(homeJsx, /useState\(0\)/);
      assert.match(homeJsx, /Count:\s*\{count\}/);
      assert.match(homeJsx, /className="container"/);
      assert.doesNotMatch(homeJsx, /className="app-container"|\{\{/);

      const indexCss = await fs.readFile(
        path.join(result.targetDir, "src/index.css"),
        "utf8"
      );
      assert.match(indexCss, /^\.container \{/m);
      assert.doesNotMatch(indexCss, /\.app-container|tailwindcss/);
      const cssLines = indexCss.trimEnd().split(/\r?\n/);
      assert.equal(
        cssLines.length,
        45,
        `Expected MVC plain CSS line count 45, got ${cssLines.length}`
      );

      if (item.router) {
        assert.match(mainJsx, /BrowserRouter/);
        assert.match(appJsx, /MainLayout/);
        assert.match(appJsx, /AppRoutes/);
        const navbarJsx = await fs.readFile(
          path.join(result.targetDir, "src/components/Navbar.jsx"),
          "utf8"
        );
        const appRoutesJsx = await fs.readFile(
          path.join(result.targetDir, "src/routes/AppRoutes.jsx"),
          "utf8"
        );
        assert.match(navbarJsx, /NavLink/);
        assert.match(appRoutesJsx, /path="\/"/);
        assert.match(appRoutesJsx, /path="\/about"/);
        assert.match(appRoutesJsx, /path="\*"/);
      } else {
        assert.doesNotMatch(mainJsx, /react-router-dom/);
        assert.doesNotMatch(appJsx, /AppRoutes|MainLayout/);
        await assertAbsent(result.targetDir, [
          "src/components",
          "src/layouts",
          "src/routes",
          "src/pages/About.jsx",
        ]);
      }

      if (item.axios) {
        const envContent = await fs.readFile(
          path.join(result.targetDir, ".env"),
          "utf8"
        );
        const envExample = await fs.readFile(
          path.join(result.targetDir, ".env.example"),
          "utf8"
        );
        assert.match(
          envContent,
          /^VITE_API_BASE_URL=http:\/\/localhost:5000\/api$/m
        );
        assert.match(
          envExample,
          /^VITE_API_BASE_URL=http:\/\/localhost:5000\/api$/m
        );
        const apiJs = await fs.readFile(
          path.join(result.targetDir, "src/services/api.js"),
          "utf8"
        );
        assert.match(apiJs, /axios\.create/);
        assert.match(apiJs, /timeout:\s*5000/);
        assert.match(apiJs, /VITE_API_BASE_URL/);
        assert.match(homeJsx, /apiClient\.get\("\/health"\)/);
        assert.match(homeJsx, /Check API/);
      } else {
        assert.doesNotMatch(homeJsx, /axios|apiClient/);
        await assertAbsent(result.targetDir, [
          ".env",
          ".env.example",
          "src/services",
        ]);
      }

      const gitignore = await fs.readFile(
        path.join(result.targetDir, ".gitignore"),
        "utf8"
      );
      assert.match(gitignore, /^\.env$/m);
      assert.match(gitignore, /!\.env\.example/);

      const readme = await fs.readFile(
        path.join(result.targetDir, "README.md"),
        "utf8"
      );
      const readmeLines = readme.trimEnd().split(/\r?\n/);
      assert.equal(readmeLines.length <= 35, true);
      assert.doesNotMatch(readme, /├──/);
      assert.doesNotMatch(readme, /\{\{[a-zA-Z0-9_]+\}\}/);
    }
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("promptFrontendOptions handles defaults (Router/Axios No), selections, partial flags, and cancellation", async () => {
  const rootTemp = await createTestRunDir("rdk-frontend-prompt-");
  try {
    // 1. Pressing Enter through defaults chooses my-frontend, mvc, javascript, plain, state=none, router=false, axios=false, confirmed=true
    const out1 = createMemoryOutput();
    const res1 = await promptFrontendOptions({
      cwd: rootTemp,
      stdin: createMockInputStream(["", "", "", "", "", "", "", ""]),
      stdout: out1.stream,
    });
    assert.deepEqual(
      {
        confirmed: res1.confirmed,
        projectName: res1.projectName,
        architecture: res1.architecture,
        language: res1.language,
        styling: res1.styling,
        state: res1.state,
        router: res1.router,
        axios: res1.axios,
      },
      {
        confirmed: true,
        projectName: "my-frontend",
        architecture: "mvc",
        language: "javascript",
        styling: "plain",
        state: "none",
        router: false,
        axios: false,
      }
    );
    assert.match(out1.read(), /Select styling:/);
    assert.match(out1.read(), /Select state management:/);
    assert.match(out1.read(), /Include React Router.*\(y\/N\)/);
    assert.match(out1.read(), /Include Axios.*\(y\/N\)/);

    // 2. Enabling Tailwind, Redux, Router and Axios interactively, plus invalid answer recovery
    const out2 = createMemoryOutput();
    const res2 = await promptFrontendOptions({
      cwd: rootTemp,
      stdin: createMockInputStream(["shop-ui", "9", "1", "1", "2", "2", "maybe", "y", "y", "n"]),
      stdout: out2.stream,
    });
    assert.equal(res2.projectName, "shop-ui");
    assert.equal(res2.styling, "tailwind");
    assert.equal(res2.state, "redux");
    assert.equal(res2.router, true);
    assert.equal(res2.axios, true);
    assert.equal(res2.confirmed, false);
    assert.match(out2.read(), /Invalid selection/);
    assert.match(out2.read(), /Please answer y \(yes\) or n \(no\)/);

    // 3. Partial CLI flags skip corresponding prompts
    const out3 = createMemoryOutput();
    const res3 = await promptFrontendOptions({
      initialProjectName: "preselected-ui",
      initialArchitecture: "MVC",
      initialLanguage: "JavaScript",
      initialStyling: "Tailwind",
      initialState: "Redux",
      initialRouter: true,
      cwd: rootTemp,
      stdin: createMockInputStream(["y", ""]),
      stdout: out3.stream,
    });
    assert.equal(res3.projectName, "preselected-ui");
    assert.equal(res3.styling, "tailwind");
    assert.equal(res3.state, "redux");
    assert.equal(res3.router, true);
    assert.equal(res3.axios, true);
    assert.equal(res3.confirmed, true);
    assert.doesNotMatch(out3.read(), /Select styling:/);
    assert.doesNotMatch(out3.read(), /Select state management:/);
    assert.doesNotMatch(out3.read(), /Include React Router/);
    assert.match(out3.read(), /Include Axios/);

    // 4. EOF cancellation rejects cleanly
    await assert.rejects(
      () =>
        promptFrontendOptions({
          cwd: rootTemp,
          stdin: createMockInputStream(["cancelled-app"]),
          stdout: createMemoryOutput().stream,
        }),
      (error) =>
        error instanceof CliError && /cancelled/i.test(error.message)
    );

    // 5. Partial invalid flags reject before prompting
    await assert.rejects(
      () =>
        promptFrontendOptions({
          initialArchitecture: "hexagonal",
          cwd: rootTemp,
          stdin: createMockInputStream([]),
          stdout: createMemoryOutput().stream,
        }),
      (error) =>
        error instanceof CliError && /Unsupported frontend architecture/i.test(error.message)
    );

    await assert.rejects(
      () =>
        promptFrontendOptions({
          initialStyling: "bootstrap",
          cwd: rootTemp,
          stdin: createMockInputStream([]),
          stdout: createMemoryOutput().stream,
        }),
      (error) =>
        error instanceof CliError && /Unsupported frontend styling/i.test(error.message)
    );

    await assert.rejects(
      () =>
        promptFrontendOptions({
          initialState: "mobx",
          cwd: rootTemp,
          stdin: createMockInputStream([]),
          stdout: createMemoryOutput().stream,
        }),
      (error) =>
        error instanceof CliError && /Unsupported frontend state/i.test(error.message)
    );

    // 7. Interactive Modular choice ("2") + partial --architecture MODULAR
    const outMod = createMemoryOutput();
    const resMod = await promptFrontendOptions({
      cwd: rootTemp,
      stdin: createMockInputStream(["mod-ui", "2", "2", "", "1", "y", "y", ""]),
      stdout: outMod.stream,
    });
    assert.equal(resMod.projectName, "mod-ui");
    assert.equal(resMod.architecture, "modular");
    assert.equal(resMod.language, "typescript");
    assert.equal(resMod.styling, "plain");
    assert.equal(resMod.state, "none");
    assert.equal(resMod.router, true);
    assert.equal(resMod.axios, true);
    assert.equal(resMod.confirmed, true);
    assert.match(outMod.read(), /Modular \/ feature-based/);

    const outModPartial = createMemoryOutput();
    const resModPartial = await promptFrontendOptions({
      initialProjectName: "mod-partial",
      initialArchitecture: "MODULAR",
      cwd: rootTemp,
      stdin: createMockInputStream(["1", "2", "2", "", "", ""]),
      stdout: outModPartial.stream,
    });
    assert.equal(resModPartial.architecture, "modular");
    assert.equal(resModPartial.language, "javascript");
    assert.equal(resModPartial.styling, "tailwind");
    assert.equal(resModPartial.state, "redux");
    assert.doesNotMatch(outModPartial.read(), /Select architecture:/);

    // 6. Interactive TypeScript choice ("2") + partial --language TypeScript skipping prompt
    const out4 = createMemoryOutput();
    const res4 = await promptFrontendOptions({
      cwd: rootTemp,
      stdin: createMockInputStream(["ts-app", "1", "2", "", "1", "y", "n", ""]),
      stdout: out4.stream,
    });
    assert.equal(res4.projectName, "ts-app");
    assert.equal(res4.language, "typescript");
    assert.equal(res4.styling, "plain");
    assert.equal(res4.state, "none");
    assert.equal(res4.router, true);
    assert.equal(res4.axios, false);
    assert.equal(res4.confirmed, true);
    assert.match(out4.read(), /TypeScript \(TSX\)/);

    const out5 = createMemoryOutput();
    const res5 = await promptFrontendOptions({
      initialProjectName: "ts-partial",
      initialLanguage: "TypeScript",
      cwd: rootTemp,
      stdin: createMockInputStream(["1", "", "2", "", "", ""]),
      stdout: out5.stream,
    });
    assert.equal(res5.language, "typescript");
    assert.equal(res5.state, "redux");
    assert.doesNotMatch(out5.read(), /Select language:/);
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("generateFrontendProject generates all four TypeScript Router/Axios combinations cleanly", async () => {
  const rootTemp = await createTestRunDir("rdk-frontend-ts-matrix-");
  try {
    const cases = [
      {
        name: "ts-core",
        router: false,
        axios: false,
        expectedFiles: CORE_TS_FRONTEND_FILES,
      },
      {
        name: "ts-router",
        router: true,
        axios: false,
        expectedFiles: [
          ...CORE_TS_FRONTEND_FILES,
          ...TS_ROUTER_EXTRA_FILES,
        ].sort(),
      },
      {
        name: "ts-axios",
        router: false,
        axios: true,
        expectedFiles: [
          ...CORE_TS_FRONTEND_FILES,
          ...TS_AXIOS_EXTRA_FILES,
        ].sort(),
      },
      {
        name: "ts-full",
        router: true,
        axios: true,
        expectedFiles: [
          ...CORE_TS_FRONTEND_FILES,
          ...TS_ROUTER_EXTRA_FILES,
          ...TS_AXIOS_EXTRA_FILES,
        ].sort(),
      },
    ];

    for (const item of cases) {
      const result = await generateFrontendProject({
        projectName: item.name,
        language: "typescript",
        router: item.router,
        axios: item.axios,
        cwd: rootTemp,
      });

      assert.deepEqual([...result.files].sort(), item.expectedFiles);
      assert.equal(
        result.files.some((f) => /^src\/.*\.(js|jsx)$/.test(f)),
        false
      );

      // No artificial folders or split tsconfig files.
      await assertAbsent(result.targetDir, [
        "src/controllers",
        "src/models",
        "src/hooks",
        "tsconfig.app.json",
        "tsconfig.node.json",
        "vite.config.ts",
      ]);

      const pkg = JSON.parse(
        await fs.readFile(path.join(result.targetDir, "package.json"), "utf8")
      );
      assert.equal(pkg.name, item.name);
      assert.equal(pkg.private, true);
      assert.equal(pkg.type, "module");
      assert.equal(pkg.engines.node, compatibility.node.frontendVite8Minimum);
      assert.deepEqual(pkg.scripts, {
        dev: "vite",
        typecheck: "tsc --noEmit",
        build: "tsc --noEmit && vite build",
        preview: "vite preview",
      });
      assert.deepEqual(pkg.devDependencies, {
        "@types/react": compatibility.packages.typesReact.version,
        "@types/react-dom": compatibility.packages.typesReactDom.version,
        "@vitejs/plugin-react": compatibility.packages.vitejsPluginReact.version,
        typescript: compatibility.packages.typescript.version,
        vite: compatibility.packages.vite.version,
      });
      assert.equal(Object.hasOwn(pkg.devDependencies, "@types/node"), false);
      assert.equal(
        Object.hasOwn(pkg.dependencies, "react-router-dom"),
        item.router
      );
      assert.equal(Object.hasOwn(pkg.dependencies, "axios"), item.axios);
      assert.equal(Object.hasOwn(pkg.dependencies, "rdk"), false);
      assert.equal(
        Object.hasOwn(pkg.dependencies, "ravinder-devkit-cli"),
        false
      );

      // Verify single strict tsconfig.json and JS vite.config.js.
      const tsconfig = JSON.parse(
        await fs.readFile(path.join(result.targetDir, "tsconfig.json"), "utf8")
      );
      assert.equal(tsconfig.compilerOptions.strict, true);
      assert.equal(tsconfig.compilerOptions.noUnusedLocals, true);
      assert.equal(tsconfig.compilerOptions.noUnusedParameters, true);
      assert.equal(tsconfig.compilerOptions.noEmit, true);
      assert.equal(tsconfig.compilerOptions.jsx, "react-jsx");
      assert.deepEqual(tsconfig.compilerOptions.types, ["vite/client"]);
      assert.deepEqual(tsconfig.include, ["src"]);

      const indexHtml = await fs.readFile(
        path.join(result.targetDir, "index.html"),
        "utf8"
      );
      assert.match(indexHtml, new RegExp(`<title>${item.name}</title>`));
      assert.match(indexHtml, /\/src\/main\.tsx/);

      // Ensure no lazy `any` types appear in generated TypeScript source files.
      for (const relPath of result.files.filter((f) => /\.(ts|tsx)$/.test(f))) {
        const content = await fs.readFile(
          path.join(result.targetDir, relPath),
          "utf8"
        );
        assert.doesNotMatch(
          content,
          /:\s*any\b|\bas\s+any\b/,
          `Unexpected any type in ${relPath}`
        );
      }

      const mainTsx = await fs.readFile(
        path.join(result.targetDir, "src/main.tsx"),
        "utf8"
      );
      const appTsx = await fs.readFile(
        path.join(result.targetDir, "src/App.tsx"),
        "utf8"
      );
      const homeTsx = await fs.readFile(
        path.join(result.targetDir, "src/pages/Home.tsx"),
        "utf8"
      );
      assert.match(homeTsx, /useState<number>\(0\)/);
      assert.match(homeTsx, /className="container"/);
      assert.doesNotMatch(homeTsx, /className="app-container"|\{\{/);

      if (item.router) {
        assert.match(mainTsx, /BrowserRouter/);
        assert.match(appTsx, /MainLayout/);
        assert.match(appTsx, /AppRoutes/);
        const layoutTsx = await fs.readFile(
          path.join(result.targetDir, "src/layouts/MainLayout.tsx"),
          "utf8"
        );
        const navbarTsx = await fs.readFile(
          path.join(result.targetDir, "src/components/Navbar.tsx"),
          "utf8"
        );
        assert.match(layoutTsx, /interface MainLayoutProps/);
        assert.match(navbarTsx, /NavLink/);
      } else {
        assert.doesNotMatch(mainTsx, /react-router-dom/);
        assert.doesNotMatch(appTsx, /AppRoutes|MainLayout/);
        await assertAbsent(result.targetDir, [
          "src/components",
          "src/layouts",
          "src/routes",
          "src/pages/About.tsx",
        ]);
      }

      if (item.axios) {
        const viteEnvDts = await fs.readFile(
          path.join(result.targetDir, "src/vite-env.d.ts"),
          "utf8"
        );
        assert.match(viteEnvDts, /VITE_API_BASE_URL/);
        const envContent = await fs.readFile(
          path.join(result.targetDir, ".env"),
          "utf8"
        );
        assert.match(
          envContent,
          /^VITE_API_BASE_URL=http:\/\/localhost:5000\/api$/m
        );
        const apiTs = await fs.readFile(
          path.join(result.targetDir, "src/services/api.ts"),
          "utf8"
        );
        assert.match(apiTs, /AxiosInstance/);
        assert.match(apiTs, /timeout:\s*5000/);
        assert.match(homeTsx, /interface ApiState/);
        assert.match(homeTsx, /apiClient\.get\("\/health"\)/);
      } else {
        assert.doesNotMatch(homeTsx, /axios|apiClient/);
        await assertAbsent(result.targetDir, [
          ".env",
          ".env.example",
          "src/services",
          "src/vite-env.d.ts",
        ]);
      }

      const readme = await fs.readFile(
        path.join(result.targetDir, "README.md"),
        "utf8"
      );
      const readmeLines = readme.trimEnd().split(/\r?\n/);
      assert.equal(readmeLines.length <= 35, true);
      assert.match(readme, /npm run typecheck/);
      assert.doesNotMatch(readme, /tsconfig\.app\.json/);
      assert.doesNotMatch(readme, /├──/);
      assert.doesNotMatch(readme, /\{\{[a-zA-Z0-9_]+\}\}/);
    }
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("handleCreateCommand handles frontend generation, failed install preservation, and cross-type flag errors", async () => {
  const rootTemp = await createTestRunDir("rdk-frontend-cmd-");
  try {
    const outOk = createMemoryOutput();
    const errOk = createMemoryOutput();
    let installedPath = null;

    const code = await handleCreateCommand(["frontend", "web-app"], {
      flags: {
        yes: true,
        skipInstall: false,
        router: true,
        axios: false,
      },
      cwd: rootTemp,
      logger: createLogger({ stdout: outOk.stream, stderr: errOk.stream }),
      installRunner: async (targetDir) => {
        installedPath = targetDir;
      },
    });
    assert.equal(code, 0);
    assert.equal(installedPath, path.join(rootTemp, "web-app"));
    assert.match(outOk.read(), /Created 13 files/);
    assert.match(outOk.read(), /Dependencies installed successfully/);
    assert.doesNotMatch(outOk.read(), /Review \.env/);

    const outAxios = createMemoryOutput();
    const axiosCode = await handleCreateCommand(["frontend", "web-axios"], {
      flags: {
        yes: true,
        skipInstall: true,
        router: false,
        axios: true,
      },
      cwd: rootTemp,
      logger: createLogger({
        stdout: outAxios.stream,
        stderr: createMemoryOutput().stream,
      }),
    });
    assert.equal(axiosCode, 0);
    assert.match(outAxios.read(), /Created 12 files/);
    assert.match(outAxios.read(), /Review \.env/);

    // Failed install preserves generated files and returns exit code 1.
    const outFail = createMemoryOutput();
    const errFail = createMemoryOutput();
    const failCode = await handleCreateCommand(["frontend", "web-fail"], {
      flags: { yes: true, skipInstall: false },
      cwd: rootTemp,
      logger: createLogger({ stdout: outFail.stream, stderr: errFail.stream }),
      installRunner: async () => {
        throw new Error("simulated npm failure");
      },
    });
    assert.equal(failCode, 1);
    assert.match(errFail.read(), /Project files were preserved/);
    assert.equal(
      (await fs.stat(path.join(rootTemp, "web-fail/package.json"))).isFile(),
      true
    );

    // Cross-type flag errors
    await assert.rejects(
      () =>
        handleCreateCommand(["frontend", "x"], {
          flags: { yes: true, skipInstall: true, orm: "prisma" },
          cwd: rootTemp,
          logger: createLogger({
            stdout: createMemoryOutput().stream,
            stderr: createMemoryOutput().stream,
          }),
        }),
      (error) => error instanceof CliError && /--orm/.test(error.message)
    );

    await assert.rejects(
      () =>
        handleCreateCommand(["backend", "y"], {
          flags: { yes: true, skipInstall: true, router: true },
          cwd: rootTemp,
          logger: createLogger({
            stdout: createMemoryOutput().stream,
            stderr: createMemoryOutput().stream,
          }),
        }),
      (error) => error instanceof CliError && /--router/.test(error.message)
    );
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

const MODULAR_CORE_JS_FILES = [
  ".gitignore",
  "index.html",
  "package.json",
  "README.md",
  "src/App.jsx",
  "src/index.css",
  "src/main.jsx",
  "src/modules/counter/Counter.jsx",
  "vite.config.js",
];

const MODULAR_ROUTER_JS_EXTRA = [
  "src/modules/about/About.jsx",
  "src/routes/AppRoutes.jsx",
  "src/shared/MainLayout.jsx",
  "src/shared/Navbar.jsx",
];

const MODULAR_AXIOS_JS_EXTRA = [
  ".env",
  ".env.example",
  "src/modules/health/HealthCheck.jsx",
  "src/shared/api.js",
];

const MODULAR_CORE_TS_FILES = [
  ".gitignore",
  "index.html",
  "package.json",
  "README.md",
  "src/App.tsx",
  "src/index.css",
  "src/main.tsx",
  "src/modules/counter/Counter.tsx",
  "tsconfig.json",
  "vite.config.js",
];

const MODULAR_ROUTER_TS_EXTRA = [
  "src/modules/about/About.tsx",
  "src/routes/AppRoutes.tsx",
  "src/shared/MainLayout.tsx",
  "src/shared/Navbar.tsx",
];

const MODULAR_AXIOS_TS_EXTRA = [
  ".env",
  ".env.example",
  "src/modules/health/HealthCheck.tsx",
  "src/shared/api.ts",
  "src/vite-env.d.ts",
];

test("generateFrontendProject generates all eight React Modular combinations (JS & TS) cleanly", async () => {
  const rootTemp = await createTestRunDir("rdk-frontend-modular-matrix-");
  try {
    const cases = [
      {
        name: "mod-js-core",
        language: "javascript",
        router: false,
        axios: false,
        expectedFiles: MODULAR_CORE_JS_FILES.sort(),
      },
      {
        name: "mod-js-router",
        language: "javascript",
        router: true,
        axios: false,
        expectedFiles: [
          ...MODULAR_CORE_JS_FILES,
          ...MODULAR_ROUTER_JS_EXTRA,
        ].sort(),
      },
      {
        name: "mod-js-axios",
        language: "javascript",
        router: false,
        axios: true,
        expectedFiles: [
          ...MODULAR_CORE_JS_FILES,
          ...MODULAR_AXIOS_JS_EXTRA,
        ].sort(),
      },
      {
        name: "mod-js-full",
        language: "javascript",
        router: true,
        axios: true,
        expectedFiles: [
          ...MODULAR_CORE_JS_FILES,
          ...MODULAR_ROUTER_JS_EXTRA,
          ...MODULAR_AXIOS_JS_EXTRA,
        ].sort(),
      },
      {
        name: "mod-ts-core",
        language: "typescript",
        router: false,
        axios: false,
        expectedFiles: MODULAR_CORE_TS_FILES.sort(),
      },
      {
        name: "mod-ts-router",
        language: "typescript",
        router: true,
        axios: false,
        expectedFiles: [
          ...MODULAR_CORE_TS_FILES,
          ...MODULAR_ROUTER_TS_EXTRA,
        ].sort(),
      },
      {
        name: "mod-ts-axios",
        language: "typescript",
        router: false,
        axios: true,
        expectedFiles: [
          ...MODULAR_CORE_TS_FILES,
          ...MODULAR_AXIOS_TS_EXTRA,
        ].sort(),
      },
      {
        name: "mod-ts-full",
        language: "typescript",
        router: true,
        axios: true,
        expectedFiles: [
          ...MODULAR_CORE_TS_FILES,
          ...MODULAR_ROUTER_TS_EXTRA,
          ...MODULAR_AXIOS_TS_EXTRA,
        ].sort(),
      },
    ];

    for (const item of cases) {
      const isTs = item.language === "typescript";
      const jsExt = isTs ? "ts" : "js";
      const jsxExt = isTs ? "tsx" : "jsx";

      const result = await generateFrontendProject({
        projectName: item.name,
        architecture: "modular",
        language: item.language,
        router: item.router,
        axios: item.axios,
        cwd: rootTemp,
      });

      assert.deepEqual([...result.files].sort(), item.expectedFiles);

      // No barrel files or MVC directories anywhere in Modular output.
      await assertAbsent(result.targetDir, [
        "src/pages",
        "src/controllers",
        "src/models",
        "src/hooks",
        "src/services",
        "src/layouts",
        "src/components",
        "src/shared/components",
        "src/shared/layouts",
        "src/shared/services",
        "src/shared/hooks",
        `src/modules/counter/index.${jsExt}`,
        `src/modules/about/index.${jsExt}`,
        `src/modules/health/index.${jsExt}`,
        `src/shared/index.${jsExt}`,
      ]);

      const pkg = JSON.parse(
        await fs.readFile(path.join(result.targetDir, "package.json"), "utf8")
      );
      assert.equal(pkg.name, item.name);
      assert.equal(pkg.private, true);
      assert.equal(pkg.type, "module");
      assert.equal(Object.hasOwn(pkg.dependencies, "rdk"), false);
      assert.equal(
        Object.hasOwn(pkg.dependencies, "ravinder-devkit-cli"),
        false
      );
      assert.equal(
        Object.hasOwn(pkg.dependencies, "react-router-dom"),
        item.router
      );
      assert.equal(Object.hasOwn(pkg.dependencies, "axios"), item.axios);
      assert.equal(Object.hasOwn(pkg.devDependencies, "@types/node"), false);

      if (isTs) {
        assert.equal(
          result.files.some((f) => /^src\/.*\.(js|jsx)$/.test(f)),
          false
        );
        await assertAbsent(result.targetDir, [
          "tsconfig.app.json",
          "tsconfig.node.json",
          "vite.config.ts",
        ]);
        const tsconfig = JSON.parse(
          await fs.readFile(path.join(result.targetDir, "tsconfig.json"), "utf8")
        );
        assert.equal(tsconfig.compilerOptions.strict, true);
        assert.equal(tsconfig.compilerOptions.noUnusedLocals, true);
        assert.equal(tsconfig.compilerOptions.noUnusedParameters, true);
        assert.equal(tsconfig.compilerOptions.noEmit, true);
        assert.deepEqual(tsconfig.compilerOptions.types, ["vite/client"]);
        assert.deepEqual(tsconfig.include, ["src"]);
        assert.deepEqual(pkg.scripts, {
          dev: "vite",
          typecheck: "tsc --noEmit",
          build: "tsc --noEmit && vite build",
          preview: "vite preview",
        });

        for (const relPath of result.files.filter((f) => /\.(ts|tsx)$/.test(f))) {
          const content = await fs.readFile(
            path.join(result.targetDir, relPath),
            "utf8"
          );
          assert.doesNotMatch(
            content,
            /:\s*any\b|\bas\s+any\b/,
            `Unexpected any type in ${relPath}`
          );
        }
      } else {
        assert.equal(
          result.files.some((f) => /\.(ts|tsx)$/.test(f)),
          false
        );
        assert.equal(Object.hasOwn(pkg.devDependencies, "typescript"), false);
        assert.equal(Object.hasOwn(pkg.devDependencies, "@types/react"), false);
        await assertAbsent(result.targetDir, [
          "tsconfig.json",
          "tsconfig.app.json",
          "tsconfig.node.json",
          "vite.config.ts",
          "src/vite-env.d.ts",
        ]);
        assert.deepEqual(pkg.scripts, {
          dev: "vite",
          build: "vite build",
          preview: "vite preview",
        });
      }

      const indexCss = await fs.readFile(
        path.join(result.targetDir, "src/index.css"),
        "utf8"
      );
      assert.match(indexCss, /^\.container \{/m);
      assert.doesNotMatch(indexCss, /\.app-container|tailwindcss/);
      const cssLines = indexCss.trimEnd().split(/\r?\n/);
      assert.equal(cssLines.length, 46);

      const appFile = await fs.readFile(
        path.join(result.targetDir, `src/App.${jsxExt}`),
        "utf8"
      );
      const counterFile = await fs.readFile(
        path.join(result.targetDir, `src/modules/counter/Counter.${jsxExt}`),
        "utf8"
      );
      assert.match(counterFile, /Count:\s*\{count\}/);

      if (!item.router && !item.axios) {
        assert.match(
          appFile,
          new RegExp(`from "\\./modules/counter/Counter\\.${jsxExt}"`)
        );
        await assertAbsent(result.targetDir, ["src/shared", "src/routes"]);
      }

      if (item.router) {
        const mainFile = await fs.readFile(
          path.join(result.targetDir, `src/main.${jsxExt}`),
          "utf8"
        );
        const routesFile = await fs.readFile(
          path.join(result.targetDir, `src/routes/AppRoutes.${jsxExt}`),
          "utf8"
        );
        const layoutFile = await fs.readFile(
          path.join(result.targetDir, `src/shared/MainLayout.${jsxExt}`),
          "utf8"
        );
        assert.match(mainFile, /BrowserRouter/);
        assert.match(appFile, /MainLayout/);
        assert.match(appFile, /AppRoutes/);
        assert.match(layoutFile, /from "\.\/Navbar/);
        assert.match(routesFile, /path="\/"/);
        assert.match(routesFile, /path="\/about"/);
        assert.match(routesFile, /path="\*"/);
        assert.equal(
          new RegExp(`modules/health/HealthCheck\\.${jsxExt}`).test(routesFile),
          item.axios
        );
      } else {
        await assertAbsent(result.targetDir, [
          "src/routes",
          "src/modules/about",
          `src/shared/MainLayout.${jsxExt}`,
          `src/shared/Navbar.${jsxExt}`,
        ]);
      }

      if (item.axios) {
        const envContent = await fs.readFile(
          path.join(result.targetDir, ".env"),
          "utf8"
        );
        const envExample = await fs.readFile(
          path.join(result.targetDir, ".env.example"),
          "utf8"
        );
        assert.match(
          envContent,
          /^VITE_API_BASE_URL=http:\/\/localhost:5000\/api$/m
        );
        assert.match(
          envExample,
          /^VITE_API_BASE_URL=http:\/\/localhost:5000\/api$/m
        );
        const apiFile = await fs.readFile(
          path.join(result.targetDir, `src/shared/api.${jsExt}`),
          "utf8"
        );
        const healthFile = await fs.readFile(
          path.join(
            result.targetDir,
            `src/modules/health/HealthCheck.${jsxExt}`
          ),
          "utf8"
        );
        assert.match(apiFile, /axios\.create/);
        assert.match(apiFile, /timeout:\s*5000/);
        assert.match(healthFile, /from "\.\.\/\.\.\/shared\/api/);
        assert.match(healthFile, /apiClient\.get\("\/health"\)/);
        if (!item.router) {
          assert.match(appFile, /HealthCheck/);
          assert.match(appFile, /Counter/);
        }
        if (isTs) {
          const viteEnv = await fs.readFile(
            path.join(result.targetDir, "src/vite-env.d.ts"),
            "utf8"
          );
          assert.match(viteEnv, /VITE_API_BASE_URL/);
          assert.match(apiFile, /AxiosInstance/);
          assert.match(healthFile, /interface ApiState/);
        }
      } else {
        await assertAbsent(result.targetDir, [
          ".env",
          ".env.example",
          "src/modules/health",
          `src/shared/api.${jsExt}`,
          "src/vite-env.d.ts",
        ]);
      }

      const readme = await fs.readFile(
        path.join(result.targetDir, "README.md"),
        "utf8"
      );
      const readmeLines = readme.trimEnd().split(/\r?\n/);
      assert.equal(readmeLines.length <= 35, true);
      assert.match(readme, new RegExp(`src/modules/counter/Counter\\.${jsxExt}`));
      assert.doesNotMatch(readme, /src\/pages\//);
      assert.doesNotMatch(readme, /\{\{[a-zA-Z0-9_]+\}\}/);

      const viteConfig = await fs.readFile(
        path.join(result.targetDir, "vite.config.js"),
        "utf8"
      );
      assert.doesNotMatch(viteConfig, /tailwindcss/);
      assert.equal(
        Object.hasOwn(pkg.devDependencies, "tailwindcss"),
        false
      );
      assert.equal(
        Object.hasOwn(pkg.devDependencies, "@tailwindcss/vite"),
        false
      );
    }
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("generateFrontendProject supports Tailwind CSS v4 across all 16 frontend combinations cleanly", async () => {
  const rootTemp = await createTestRunDir("rdk-frontend-tailwind-matrix-");
  try {
    const fileCountTable = {
      mvc: {
        javascript: { core: 9, router: 13, axios: 12, full: 16 },
        typescript: { core: 10, router: 14, axios: 14, full: 18 },
      },
      modular: {
        javascript: { core: 9, router: 13, axios: 13, full: 17 },
        typescript: { core: 10, router: 14, axios: 15, full: 19 },
      },
    };

    const featureCombos = [
      { key: "core", router: false, axios: false },
      { key: "router", router: true, axios: false },
      { key: "axios", router: false, axios: true },
      { key: "full", router: true, axios: true },
    ];

    for (const architecture of ["mvc", "modular"]) {
      for (const language of ["javascript", "typescript"]) {
        for (const combo of featureCombos) {
          const projectName = `tw-${architecture}-${language === "typescript" ? "ts" : "js"}-${combo.key}`;
          const result = await generateFrontendProject({
            projectName,
            architecture,
            language,
            styling: "tailwind",
            router: combo.router,
            axios: combo.axios,
            cwd: rootTemp,
          });

          const expectedCount = fileCountTable[architecture][language][combo.key];
          assert.equal(
            result.files.length,
            expectedCount,
            `${projectName} file count`
          );

          const pkg = JSON.parse(
            await fs.readFile(path.join(result.targetDir, "package.json"), "utf8")
          );
          assert.equal(
            pkg.devDependencies["@tailwindcss/vite"],
            compatibility.packages.tailwindcssVite.version
          );
          assert.equal(
            pkg.devDependencies.tailwindcss,
            compatibility.packages.tailwindcss.version
          );
          assert.equal(Object.hasOwn(pkg.devDependencies, "@types/node"), false);
          assert.equal(
            Object.hasOwn(pkg.dependencies, "react-router-dom"),
            combo.router
          );
          assert.equal(Object.hasOwn(pkg.dependencies, "axios"), combo.axios);

          const viteConfig = await fs.readFile(
            path.join(result.targetDir, "vite.config.js"),
            "utf8"
          );
          assert.match(viteConfig, /import tailwindcss from "@tailwindcss\/vite";/);
          assert.match(viteConfig, /plugins:\s*\[react\(\),\s*tailwindcss\(\)\]/);

          const jsxExt = language === "typescript" ? "tsx" : "jsx";
          const indexCss = await fs.readFile(
            path.join(result.targetDir, "src/index.css"),
            "utf8"
          );
          assert.match(indexCss, /^@import "tailwindcss";/);
          assert.match(indexCss, /@apply/);
          assert.match(indexCss, /h1\s*\{\s*@apply text-\[2rem\] leading-normal font-bold;\s*\}/);
          assert.match(indexCss, /h2\s*\{\s*@apply text-2xl leading-normal font-bold;\s*\}/);
          assert.match(indexCss, /\.app-container\s*\{/);
          assert.doesNotMatch(indexCss, /(^|[^-])\.container\s*\{/m);
          assert.equal(/\.feature/.test(indexCss), architecture === "modular");

          const entryTargets =
            architecture === "mvc"
              ? [`src/pages/Home.${jsxExt}`]
              : [
                  combo.router
                    ? `src/routes/AppRoutes.${jsxExt}`
                    : `src/App.${jsxExt}`,
                ];
          if (combo.router) {
            entryTargets.push(
              architecture === "mvc"
                ? `src/pages/About.${jsxExt}`
                : `src/modules/about/About.${jsxExt}`,
              `src/routes/AppRoutes.${jsxExt}`
            );
          }

          for (const relTarget of new Set(entryTargets)) {
            const content = await fs.readFile(
              path.join(result.targetDir, relTarget),
              "utf8"
            );
            assert.match(content, /className="app-container"/, relTarget);
            assert.doesNotMatch(
              content,
              /className="container"|\{\{[a-zA-Z0-9_]+\}\}/,
              relTarget
            );
          }

          await assertAbsent(result.targetDir, [
            "tailwind.config.js",
            "postcss.config.js",
          ]);
          if (!combo.axios) {
            await assertAbsent(result.targetDir, [".env", ".env.example"]);
          }

          const readme = await fs.readFile(
            path.join(result.targetDir, "README.md"),
            "utf8"
          );
          assert.match(readme, /Tailwind CSS/);
          assert.doesNotMatch(readme, /Redux Toolkit/);
          assert.doesNotMatch(readme, /\{\{[a-zA-Z0-9_]+\}\}/);
        }
      }
    }
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

test("generateFrontendProject supports Redux Toolkit across all 16 structural and 32 styling combinations while preserving state=none", async () => {
  const rootTemp = await createTestRunDir("rdk-frontend-redux-matrix-");
  try {
    const baseFileCounts = {
      mvc: {
        javascript: { core: 9, router: 13, axios: 12, full: 16 },
        typescript: { core: 10, router: 14, axios: 14, full: 18 },
      },
      modular: {
        javascript: { core: 9, router: 13, axios: 13, full: 17 },
        typescript: { core: 10, router: 14, axios: 15, full: 19 },
      },
    };

    const featureCombos = [
      { key: "core", router: false, axios: false },
      { key: "router", router: true, axios: false },
      { key: "axios", router: false, axios: true },
      { key: "full", router: true, axios: true },
    ];

    for (const architecture of ["mvc", "modular"]) {
      const shortArch = architecture === "modular" ? "mod" : "mvc";
      for (const language of ["javascript", "typescript"]) {
        const isTs = language === "typescript";
        const jsExt = isTs ? "ts" : "js";
        const jsxExt = isTs ? "tsx" : "jsx";
        const shortLang = isTs ? "ts" : "js";

        for (const styling of ["plain", "tailwind"]) {
          const shortStyle = styling === "tailwind" ? "tw" : "pl";
          for (const combo of featureCombos) {
            const baseCount = baseFileCounts[architecture][language][combo.key];

            // 1. State=none preserves exact files, dependencies, and no Redux artifacts across all 32 combinations
            const noneResult = await generateFrontendProject({
              projectName: `none-${shortArch}-${shortLang}-${shortStyle}-${combo.key}`,
              architecture,
              language,
              styling,
              state: "none",
              router: combo.router,
              axios: combo.axios,
              cwd: rootTemp,
            });
            assert.equal(noneResult.files.length, baseCount);
            const nonePkg = JSON.parse(
              await fs.readFile(path.join(noneResult.targetDir, "package.json"), "utf8")
            );
            assert.equal(Object.hasOwn(nonePkg.dependencies, "@reduxjs/toolkit"), false);
            assert.equal(Object.hasOwn(nonePkg.dependencies, "react-redux"), false);
            await assertAbsent(noneResult.targetDir, [
              `src/store/store.${jsExt}`,
              `src/store/counterSlice.${jsExt}`,
              `src/shared/store.${jsExt}`,
              `src/modules/counter/counterSlice.${jsExt}`,
            ]);
            const noneMain = await fs.readFile(
              path.join(noneResult.targetDir, `src/main.${jsxExt}`),
              "utf8"
            );
            assert.doesNotMatch(noneMain, /Provider|react-redux|store/);
            assert.equal(/BrowserRouter/.test(noneMain), combo.router);
            const noneReadme = await fs.readFile(
              path.join(noneResult.targetDir, "README.md"),
              "utf8"
            );
            assert.doesNotMatch(noneReadme, /Redux Toolkit/);

            // 2. State=redux supports all 32 combinations cleanly (16 structural x Plain/Tailwind)
            const reduxName = `redux-${shortArch}-${shortLang}-${shortStyle}-${combo.key}`;
            const reduxResult = await generateFrontendProject({
              projectName: reduxName,
              architecture,
              language,
              styling,
              state: "redux",
              router: combo.router,
              axios: combo.axios,
              cwd: rootTemp,
            });
            assert.equal(reduxResult.files.length, baseCount + 2, reduxName);

            const reduxPkg = JSON.parse(
              await fs.readFile(path.join(reduxResult.targetDir, "package.json"), "utf8")
            );
            assert.equal(
              reduxPkg.dependencies["@reduxjs/toolkit"],
              compatibility.packages.reduxToolkit.version
            );
            assert.equal(
              reduxPkg.dependencies["react-redux"],
              compatibility.packages.reactRedux.version
            );
            assert.equal(Object.hasOwn(reduxPkg.dependencies, "react-router-dom"), combo.router);
            assert.equal(Object.hasOwn(reduxPkg.dependencies, "axios"), combo.axios);
            assert.equal(Object.hasOwn(reduxPkg.devDependencies, "tailwindcss"), styling === "tailwind");

            await assertAbsent(reduxResult.targetDir, [
              `src/store/hooks.${jsExt}`,
              `src/store/index.${jsExt}`,
              `src/shared/hooks.${jsExt}`,
              `src/shared/index.${jsExt}`,
              `src/modules/counter/index.${jsExt}`,
            ]);

            const storeRelPath =
              architecture === "mvc" ? `src/store/store.${jsExt}` : `src/shared/store.${jsExt}`;
            const sliceRelPath =
              architecture === "mvc"
                ? `src/store/counterSlice.${jsExt}`
                : `src/modules/counter/counterSlice.${jsExt}`;

            const storeCode = await fs.readFile(
              path.join(reduxResult.targetDir, storeRelPath),
              "utf8"
            );
            const sliceCode = await fs.readFile(
              path.join(reduxResult.targetDir, sliceRelPath),
              "utf8"
            );
            assert.match(storeCode, /configureStore/);
            assert.match(
              storeCode,
              architecture === "mvc"
                ? new RegExp(`\\.\\/counterSlice\\.${jsExt}`)
                : new RegExp(`\\.\\.\\/modules\\/counter\\/counterSlice\\.${jsExt}`)
            );
            assert.match(sliceCode, /createSlice/);
            assert.match(sliceCode, /increment/);
            assert.match(sliceCode, /reset/);

            const mainCode = await fs.readFile(
              path.join(reduxResult.targetDir, `src/main.${jsxExt}`),
              "utf8"
            );
            assert.match(mainCode, /<Provider store=\{store\}>/);
            assert.equal(/<BrowserRouter>/.test(mainCode), combo.router);
            if (combo.router) {
              assert.match(mainCode, /<Provider store=\{store\}>\s*<BrowserRouter>\s*<App \/>/s);
            }

            const dispatchRelPath =
              architecture === "mvc"
                ? `src/pages/Home.${jsxExt}`
                : `src/modules/counter/Counter.${jsxExt}`;
            const dispatchCode = await fs.readFile(
              path.join(reduxResult.targetDir, dispatchRelPath),
              "utf8"
            );
            assert.match(dispatchCode, /useSelector/);
            assert.match(dispatchCode, /useDispatch/);
            assert.match(dispatchCode, /dispatch\(increment\(\)\)/);
            assert.match(dispatchCode, /dispatch\(reset\(\)\)/);
            if (isTs) {
              const expectedStoreImport =
                architecture === "mvc" ? "../store/store.ts" : "../../shared/store.ts";
              assert.ok(dispatchCode.includes(`import type { AppDispatch, RootState } from "${expectedStoreImport}"`));
              if (architecture === "mvc" && combo.axios) {
                assert.match(dispatchCode, /import \{ useState \} from "react";/);
                assert.match(dispatchCode, /apiClient\.get\("\/health"\)/);
              } else {
                assert.doesNotMatch(dispatchCode, /useState/);
              }
            }

            const readerRelPath = combo.router
              ? architecture === "mvc"
                ? `src/components/Navbar.${jsxExt}`
                : `src/shared/Navbar.${jsxExt}`
              : `src/App.${jsxExt}`;
            const readerCode = await fs.readFile(
              path.join(reduxResult.targetDir, readerRelPath),
              "utf8"
            );
            assert.match(readerCode, /useSelector/);
            assert.match(readerCode, /(?:Count|Store count): \{count\}/);
            if (isTs) {
              const expectedReaderImport = combo.router
                ? architecture === "mvc"
                  ? "../store/store.ts"
                  : "./store.ts"
                : architecture === "mvc"
                  ? "./store/store.ts"
                  : "./shared/store.ts";
              assert.ok(readerCode.includes(`import type { RootState } from "${expectedReaderImport}"`));
            }

            for (const relPath of reduxResult.files.filter((f) => /\.(js|jsx|ts|tsx|css|md)$/.test(f))) {
              const content = await fs.readFile(path.join(reduxResult.targetDir, relPath), "utf8");
              assert.doesNotMatch(content, /\{\{[a-zA-Z0-9_]+\}\}/, `${reduxName}/${relPath}`);
              if (isTs && /\.(ts|tsx)$/.test(relPath)) {
                assert.doesNotMatch(content, /:\s*any\b|\bas\s+any\b/, `${reduxName}/${relPath}`);
              }
            }

            const readme = await fs.readFile(
              path.join(reduxResult.targetDir, "README.md"),
              "utf8"
            );
            assert.match(readme, /Redux Toolkit/);
          }
        }
      }
    }
  } finally {
    await cleanupTestRunDir(rootTemp);
  }
});

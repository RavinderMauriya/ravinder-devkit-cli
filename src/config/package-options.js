import { CliError } from "../utils/errors.js";
import { compatibility } from "./compatibility.js";

const COMMON_RUNTIME_DEPS = Object.freeze({
  dotenv: compatibility.packages.dotenv.version,
  express: compatibility.packages.express.version,
});

const TS_COMMON_DEV_DEPS = Object.freeze({
  "@types/express": compatibility.packages.typesExpress.version,
  "@types/node": compatibility.packages.typesNode.version,
  tsx: compatibility.packages.tsx.version,
  typescript: compatibility.packages.typescript.version,
});

const MONGOOSE_TS_SCRIPTS = Object.freeze({
  build: "tsc",
  start: "node dist/index.js",
  dev: "tsx watch src/index.ts",
});

const MONGOOSE_JS_BASE = Object.freeze({
  language: "javascript",
  orm: "mongoose",
  prismaVersion: null,
  database: "mongodb",
  nodeEngine: compatibility.node.backendMongooseMinimum,
  dependencies: Object.freeze({
    ...COMMON_RUNTIME_DEPS,
    mongoose: compatibility.packages.mongoose.version,
  }),
  devDependencies: Object.freeze({}),
  scripts: Object.freeze({
    start: "node src/index.js",
    dev: "node --watch src/index.js",
  }),
});

const MONGOOSE_TS_BASE = Object.freeze({
  language: "typescript",
  orm: "mongoose",
  prismaVersion: null,
  database: "mongodb",
  nodeEngine: compatibility.node.backendMongooseMinimum,
  dependencies: Object.freeze({
    ...COMMON_RUNTIME_DEPS,
    mongoose: compatibility.packages.mongoose.version,
  }),
  devDependencies: TS_COMMON_DEV_DEPS,
  scripts: MONGOOSE_TS_SCRIPTS,
});

const PRISMA7_DEPS = Object.freeze({
  ...COMMON_RUNTIME_DEPS,
  "@prisma/adapter-pg": compatibility.packages.prismaAdapterPg7.version,
  "@prisma/client": compatibility.packages.prismaClient7.version,
  pg: compatibility.packages.pg.version,
});

const PRISMA8_DEPS = Object.freeze({
  ...COMMON_RUNTIME_DEPS,
  "@prisma/orm-family-sql": compatibility.packages.ormFamilySql8.version,
  "@prisma/orm-framework": compatibility.packages.ormFramework8.version,
  "@prisma/orm-postgres": compatibility.packages.ormPostgres8.version,
  "@prisma/orm-target-postgres": compatibility.packages.ormTargetPostgres8.version,
  "@prisma/orm-toolchain": compatibility.packages.ormToolchain8.version,
  "@types/pg": compatibility.packages.typesPg.version,
  pg: compatibility.packages.pg.version,
  "temporal-polyfill": compatibility.packages.temporalPolyfill.version,
});

const PRISMA7_JS_SCRIPTS = Object.freeze({
  postinstall: "prisma generate",
  start: "node src/index.js",
  dev: "node --watch src/index.js",
  "db:generate": "prisma generate",
  "db:migrate": "prisma migrate dev",
  "db:deploy": "prisma migrate deploy",
});

const PRISMA7_TS_SCRIPTS = Object.freeze({
  postinstall: "prisma generate",
  build: "prisma generate && tsc",
  start: "node dist/index.js",
  dev: "tsx watch src/index.ts",
  "db:generate": "prisma generate",
  "db:migrate": "prisma migrate dev",
  "db:deploy": "prisma migrate deploy",
});

const PRISMA8_JS_SCRIPTS = Object.freeze({
  postinstall: "prisma contract emit",
  start: "node src/index.js",
  dev: "node --watch src/index.js",
  "db:emit": "prisma contract emit",
  "db:init": "prisma db init",
  "db:plan": "prisma migration plan",
  "db:migrate": "prisma db migrate",
  "db:verify": "prisma db verify",
});

const PRISMA8_TS_SCRIPTS = Object.freeze({
  postinstall: "prisma contract emit",
  build:
    'prisma contract emit && tsc && node -e "import(\'node:fs\').then((fs)=>{fs.mkdirSync(\'dist/prisma\',{recursive:true});fs.copyFileSync(\'src/prisma/contract.json\',\'dist/prisma/contract.json\');fs.copyFileSync(\'src/prisma/contract.d.ts\',\'dist/prisma/contract.d.ts\');})"',
  start: "node dist/index.js",
  dev: "tsx watch src/index.ts",
  "db:emit": "prisma contract emit",
  "db:init": "prisma db init",
  "db:plan": "prisma migration plan",
  "db:migrate": "prisma db migrate",
  "db:verify": "prisma db verify",
});

const PRISMA7_JS_BASE = Object.freeze({
  language: "javascript",
  orm: "prisma",
  prismaVersion: "7",
  database: "postgresql",
  nodeEngine: compatibility.node.backendPrisma7Minimum,
  dependencies: PRISMA7_DEPS,
  devDependencies: Object.freeze({
    prisma: compatibility.packages.prisma7.version,
  }),
  scripts: PRISMA7_JS_SCRIPTS,
});

const PRISMA7_TS_BASE = Object.freeze({
  language: "typescript",
  orm: "prisma",
  prismaVersion: "7",
  database: "postgresql",
  nodeEngine: compatibility.node.backendPrisma7Minimum,
  dependencies: PRISMA7_DEPS,
  devDependencies: Object.freeze({
    "@types/pg": compatibility.packages.typesPg.version,
    ...TS_COMMON_DEV_DEPS,
    prisma: compatibility.packages.prisma7.version,
  }),
  scripts: PRISMA7_TS_SCRIPTS,
});

const PRISMA8_JS_BASE = Object.freeze({
  language: "javascript",
  orm: "prisma",
  prismaVersion: "8",
  database: "postgresql",
  nodeEngine: compatibility.node.backendPrisma8Minimum,
  dependencies: PRISMA8_DEPS,
  devDependencies: Object.freeze({
    prisma: compatibility.packages.prisma8.version,
  }),
  scripts: PRISMA8_JS_SCRIPTS,
});

const PRISMA8_TS_BASE = Object.freeze({
  language: "typescript",
  orm: "prisma",
  prismaVersion: "8",
  database: "postgresql",
  nodeEngine: compatibility.node.backendPrisma8Minimum,
  dependencies: PRISMA8_DEPS,
  devDependencies: Object.freeze({
    ...TS_COMMON_DEV_DEPS,
    prisma: compatibility.packages.prisma8.version,
  }),
  scripts: PRISMA8_TS_SCRIPTS,
});

export const BACKEND_TEMPLATES = Object.freeze({
  "mvc:javascript:mongoose:mongodb": Object.freeze({
    ...MONGOOSE_JS_BASE,
    templateSubdir: "backend/mvc/js",
    architecture: "mvc",
  }),
  "mvc:typescript:mongoose:mongodb": Object.freeze({
    ...MONGOOSE_TS_BASE,
    templateSubdir: "backend/mvc/ts",
    architecture: "mvc",
  }),
  "modular:javascript:mongoose:mongodb": Object.freeze({
    ...MONGOOSE_JS_BASE,
    templateSubdir: "backend/modular/js",
    architecture: "modular",
  }),
  "modular:typescript:mongoose:mongodb": Object.freeze({
    ...MONGOOSE_TS_BASE,
    templateSubdir: "backend/modular/ts",
    architecture: "modular",
  }),
  "mvc:javascript:prisma:7:postgresql": Object.freeze({
    ...PRISMA7_JS_BASE,
    templateSubdir: "backend/mvc/js-prisma7",
    architecture: "mvc",
  }),
  "mvc:typescript:prisma:7:postgresql": Object.freeze({
    ...PRISMA7_TS_BASE,
    templateSubdir: "backend/mvc/ts-prisma7",
    architecture: "mvc",
  }),
  "mvc:javascript:prisma:8:postgresql": Object.freeze({
    ...PRISMA8_JS_BASE,
    templateSubdir: "backend/mvc/js-prisma8",
    architecture: "mvc",
  }),
  "mvc:typescript:prisma:8:postgresql": Object.freeze({
    ...PRISMA8_TS_BASE,
    templateSubdir: "backend/mvc/ts-prisma8",
    architecture: "mvc",
  }),
  "modular:javascript:prisma:7:postgresql": Object.freeze({
    ...PRISMA7_JS_BASE,
    templateSubdir: "backend/modular/js-prisma7",
    architecture: "modular",
  }),
  "modular:typescript:prisma:7:postgresql": Object.freeze({
    ...PRISMA7_TS_BASE,
    templateSubdir: "backend/modular/ts-prisma7",
    architecture: "modular",
  }),
  "modular:javascript:prisma:8:postgresql": Object.freeze({
    ...PRISMA8_JS_BASE,
    templateSubdir: "backend/modular/js-prisma8",
    architecture: "modular",
  }),
  "modular:typescript:prisma:8:postgresql": Object.freeze({
    ...PRISMA8_TS_BASE,
    templateSubdir: "backend/modular/ts-prisma8",
    architecture: "modular",
  }),
});

/**
 * Format an object block cleanly using JSON.stringify for safe indented `package.json.tmpl` embedding.
 * Avoids raw unescaped string interpolation for commands containing quotes or backslashes.
 *
 * @param {Record<string, string>} value
 * @returns {string}
 */
export function formatJsonPropertyBlock(value) {
  return JSON.stringify(value, null, 2).replace(/\n/g, "\n  ");
}

/**
 * Look up the verified template configuration for a backend option combination.
 *
 * @param {{ architecture?: string, language?: string, orm?: string, prismaVersion?: string | null, database?: string, cors?: boolean }} [options]
 * @returns {(typeof BACKEND_TEMPLATES)[keyof typeof BACKEND_TEMPLATES] | { architecture: string, language: string, orm: string, prismaVersion: string | null, database: string, nodeEngine: string, templateSubdir: string, cors: boolean, dependencies: Record<string, string>, devDependencies: Record<string, string>, scripts: Record<string, string> }}
 */
export function getBackendTemplateConfig(options = {}) {
  if (options === null || typeof options !== "object" || Array.isArray(options)) {
    throw new CliError(
      "Template configuration options must be provided as an object."
    );
  }

  const {
    architecture = "mvc",
    language = "javascript",
    orm = "mongoose",
    prismaVersion = null,
    database,
    cors = false,
  } = options;

  if (typeof architecture !== "string") {
    throw new CliError(
      `Template option "architecture" must be a string (received ${typeof architecture}).`
    );
  }

  if (typeof language !== "string") {
    throw new CliError(
      `Template option "language" must be a string (received ${typeof language}).`
    );
  }

  if (typeof orm !== "string") {
    throw new CliError(
      `Template option "orm" must be a string (received ${typeof orm}).`
    );
  }

  if (database !== undefined && typeof database !== "string") {
    throw new CliError(
      `Template option "database" must be a string (received ${typeof database}).`
    );
  }

  if (typeof cors !== "boolean") {
    throw new CliError(
      `Template option "cors" must be a boolean (received ${typeof cors}).`
    );
  }

  if (database === "mongoose") {
    throw new CliError(
      'Invalid backend database "mongoose": "mongoose" is an ORM, not a database.',
      {
        hint: 'Use orm="mongoose" with database="mongodb".',
      }
    );
  }

  if (orm === "mongoose" && prismaVersion !== undefined && prismaVersion !== null) {
    throw new CliError(
      'Option "prismaVersion" cannot be set when ORM is "mongoose".',
      {
        hint: 'Omit "prismaVersion" for Mongoose, or pass orm="prisma".',
      }
    );
  }

  if (
    orm === "prisma" &&
    prismaVersion !== undefined &&
    prismaVersion !== null &&
    typeof prismaVersion !== "string"
  ) {
    throw new CliError(
      'Option "prismaVersion" must be a string ("7" or "8").'
    );
  }

  const resolvedDatabase =
    database ?? (orm === "prisma" ? "postgresql" : "mongodb");
  const key =
    orm === "prisma"
      ? `${architecture}:${language}:${orm}:${prismaVersion}:${resolvedDatabase}`
      : `${architecture}:${language}:${orm}:${resolvedDatabase}`;

  if (!Object.hasOwn(BACKEND_TEMPLATES, key)) {
    throw new CliError(
      `Unsupported backend combination: architecture="${architecture}", language="${language}", orm="${orm}", prismaVersion="${prismaVersion}", database="${resolvedDatabase}".`,
      {
        hint: "Supported combinations: Mongoose + MongoDB (JavaScript or TypeScript), or Prisma 7/8 + PostgreSQL (JavaScript or TypeScript) across MVC or Modular.",
      }
    );
  }

  const baseConfig = BACKEND_TEMPLATES[key];
  if (!cors) {
    return baseConfig;
  }

  const dependencies = sortPackageMap({
    ...baseConfig.dependencies,
    [compatibility.packages.cors.packageName]: compatibility.packages.cors.version,
  });

  const devDependencies =
    baseConfig.language === "typescript"
      ? sortPackageMap({
          ...baseConfig.devDependencies,
          [compatibility.packages.typesCors.packageName]:
            compatibility.packages.typesCors.version,
        })
      : baseConfig.devDependencies;

  return Object.freeze({
    ...baseConfig,
    cors: true,
    dependencies,
    devDependencies,
  });
}

function sortPackageMap(record) {
  return Object.freeze(
    Object.fromEntries(
      Object.entries(record).sort(([a], [b]) => a.localeCompare(b))
    )
  );
}

const FRONTEND_JS_SCRIPTS = Object.freeze({
  dev: "vite",
  build: "vite build",
  preview: "vite preview",
});

const FRONTEND_TS_SCRIPTS = Object.freeze({
  dev: "vite",
  typecheck: "tsc --noEmit",
  build: "tsc --noEmit && vite build",
  preview: "vite preview",
});

const FRONTEND_JS_DEV_DEPS = Object.freeze({
  "@vitejs/plugin-react": compatibility.packages.vitejsPluginReact.version,
  vite: compatibility.packages.vite.version,
});

const FRONTEND_TS_DEV_DEPS = sortPackageMap({
  "@types/react": compatibility.packages.typesReact.version,
  "@types/react-dom": compatibility.packages.typesReactDom.version,
  "@vitejs/plugin-react": compatibility.packages.vitejsPluginReact.version,
  typescript: compatibility.packages.typescript.version,
  vite: compatibility.packages.vite.version,
});

const SUPPORTED_FRONTEND_ARCHITECTURES = Object.freeze(["mvc", "modular"]);
const SUPPORTED_FRONTEND_STYLINGS = Object.freeze(["plain", "tailwind"]);
const SUPPORTED_FRONTEND_STATES = Object.freeze(["none", "redux"]);

/**
 * Look up the verified template configuration for a React frontend option combination.
 *
 * @param {{ architecture?: string, language?: string, styling?: string, state?: string, router?: boolean, axios?: boolean }} [options]
 * @returns {{ architecture: string, language: string, styling: string, state: string, router: boolean, axios: boolean, templateSubdir: string, optionSubdirs: readonly string[], nodeEngine: string, dependencies: Record<string, string>, devDependencies: Record<string, string>, scripts: Record<string, string> }}
 */
export function getFrontendTemplateConfig(options = {}) {
  if (options === null || typeof options !== "object" || Array.isArray(options)) {
    throw new CliError(
      "Template configuration options must be provided as an object."
    );
  }

  const {
    architecture = "mvc",
    language = "javascript",
    styling = "plain",
    state = "none",
    router = false,
    axios = false,
  } = options;

  if (!SUPPORTED_FRONTEND_ARCHITECTURES.includes(architecture)) {
    throw new CliError(
      `Unsupported frontend architecture "${String(architecture)}".`,
      {
        hint: 'Supported frontend architectures: "mvc" and "modular".',
      }
    );
  }

  if (language !== "javascript" && language !== "typescript") {
    throw new CliError(
      `Unsupported frontend language "${String(language)}".`,
      {
        hint: 'Supported frontend languages: "javascript" and "typescript".',
      }
    );
  }

  if (!SUPPORTED_FRONTEND_STYLINGS.includes(styling)) {
    throw new CliError(
      `Unsupported frontend styling "${String(styling)}".`,
      {
        hint: 'Supported frontend styling options: "plain" and "tailwind".',
      }
    );
  }

  if (!SUPPORTED_FRONTEND_STATES.includes(state)) {
    throw new CliError(
      `Unsupported frontend state "${String(state)}".`,
      {
        hint: 'Supported frontend state options: "none" and "redux".',
      }
    );
  }

  if (typeof router !== "boolean" || typeof axios !== "boolean") {
    throw new CliError(
      'Frontend options "router" and "axios" must be booleans.'
    );
  }

  const isTs = language === "typescript";
  const langDir = isTs ? "ts" : "js";

  const dependencies = {
    react: compatibility.packages.react.version,
    "react-dom": compatibility.packages.reactDom.version,
  };

  if (router) {
    dependencies["react-router-dom"] =
      compatibility.packages.reactRouterDom.version;
  }
  if (axios) {
    dependencies.axios = compatibility.packages.axios.version;
  }
  if (state === "redux") {
    dependencies["@reduxjs/toolkit"] =
      compatibility.packages.reduxToolkit.version;
    dependencies["react-redux"] = compatibility.packages.reactRedux.version;
  }

  const baseDevDependencies = isTs
    ? FRONTEND_TS_DEV_DEPS
    : FRONTEND_JS_DEV_DEPS;
  const devDependencies =
    styling === "tailwind"
      ? sortPackageMap({
          ...baseDevDependencies,
          "@tailwindcss/vite": compatibility.packages.tailwindcssVite.version,
          tailwindcss: compatibility.packages.tailwindcss.version,
        })
      : baseDevDependencies;

  const optionSubdirs = [];
  if (architecture === "mvc") {
    if (router) {
      optionSubdirs.push(`frontend/mvc/${langDir}-router`);
    }
    if (axios) {
      optionSubdirs.push(`frontend/mvc/${langDir}-axios`);
    }
    if (state === "redux") {
      optionSubdirs.push(`frontend/mvc/${langDir}-redux`);
    }
  } else {
    if (axios) {
      optionSubdirs.push(`frontend/modular/${langDir}-axios`);
    }
    if (router) {
      optionSubdirs.push(`frontend/modular/${langDir}-router`);
    }
    if (router && axios) {
      optionSubdirs.push(`frontend/modular/${langDir}-router-axios`);
    }
    if (state === "redux") {
      optionSubdirs.push(`frontend/modular/${langDir}-redux`);
    }
  }

  return Object.freeze({
    architecture,
    language,
    styling,
    state,
    router,
    axios,
    templateSubdir: `frontend/${architecture}/${langDir}`,
    optionSubdirs: Object.freeze(optionSubdirs),
    nodeEngine: compatibility.node.frontendVite8Minimum,
    dependencies: sortPackageMap(dependencies),
    devDependencies,
    scripts: isTs ? FRONTEND_TS_SCRIPTS : FRONTEND_JS_SCRIPTS,
  });
}

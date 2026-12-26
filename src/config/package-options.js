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
  "modular:javascript:mongoose:mongodb": Object.freeze({
    ...MONGOOSE_JS_BASE,
    templateSubdir: "backend/modular/js",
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
 * @param {{ architecture?: string, language?: string, orm?: string, prismaVersion?: string | null, database?: string }} [options]
 * @returns {(typeof BACKEND_TEMPLATES)[keyof typeof BACKEND_TEMPLATES]}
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
        hint: "Supported combinations: Mongoose + MongoDB (JavaScript), or Prisma 7/8 + PostgreSQL (JavaScript or TypeScript) across MVC or Modular.",
      }
    );
  }

  return BACKEND_TEMPLATES[key];
}

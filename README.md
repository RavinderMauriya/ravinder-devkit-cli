# Ravinder DevKit (RDK)

**Ravinder DevKit (`ravinder-devkit-cli`)** is a developer-friendly CLI that generates clean, ready-to-run Express 5 backend, React + Vite frontend, and full-stack (`client/` + `server/`) boilerplates.

Generated projects are built for a Vite-like developer experience:
- **Clean and readable code** using natural Express and React flow.
- **Minimal abstractions and dependencies** with zero unnecessary wrappers, barrel files, or base classes.
- **Easy customization** so you can edit, extend, or remove any part of the generated project.
- **Independent at runtime** — generated projects have no dependency on RDK (`ravinder-devkit-cli`).

> **Current status:** `backend` (Express 5 + Mongoose / Prisma 7 / Prisma 8), `frontend` (React 19 + Vite 8 across MVC and Modular, JavaScript and TypeScript, with optional React Router, Axios, Tailwind CSS v4, and Redux Toolkit), and `fullstack` (separate `client/` and `server/` React + Express repositories with preconfigured CORS and Axios) generators are implemented.

---

## Currently Implemented Features

- Interactive terminal prompt flows (`rdk create backend`, `rdk create frontend`, `rdk create fullstack`) and non-interactive flag mode (`--yes`, `--skip-install`).
- Destination safety validation (rejects path traversal, Windows/project reserved names, non-empty targets, file collisions, and symbolic links) with atomic staging and rollback.
- **Backend (`create backend`):**
  - Fail-fast database connection checks before binding the HTTP server, plus graceful `SIGINT`/`SIGTERM` shutdown.
  - Common JSON API contract across all 12 backend combinations (`{ status: "ok", data }` on success; `{ status: "error", message }` on `4xx`/`5xx` without leaking stack traces).
  - Health & liveness endpoints (`GET /api/health/live`, `GET /api/health`) and full User CRUD (`GET /api/users`, `GET /api/users/:id`, `POST /api/users`, `PATCH /api/users/:id`, `DELETE /api/users/:id`).
- **Frontend (`create frontend`):**
  - React 19 + Vite 8 templates in MVC (`src/pages/`, `src/components/`, `src/layouts/`, `src/routes/`, `src/services/`, `src/store/`) and Modular (`src/modules/`, flat `src/shared/`, `src/routes/`) architectures across JavaScript (JSX) and TypeScript (TSX).
  - Independent composition of optional integrations: React Router (`--router`), Axios (`--axios` with `.env` / `.env.example` and health-check integration), Tailwind CSS v4 (`--styling tailwind`), and Redux Toolkit (`--state redux` with shared counter state).
- **Full-stack (`create fullstack`):**
  - Generates separate `client/` (`<project>-client`) and `server/` (`<project>-server`) npm packages coordinated by a private root `package.json` using standard `npm --prefix` scripts (no npm workspaces and no `concurrently`).
  - Independent frontend and backend configuration via `--frontend-architecture`, `--backend-architecture`, `--frontend-language`, and `--backend-language` (overriding shared `--architecture` and `--language` shorthands).
  - Preconfigured client-server connection: Axios enabled by default (`VITE_API_BASE_URL=http://localhost:5000/api`, opt out with `--no-axios`) and Express `cors` (`CORS_ORIGIN=http://localhost:5173`) registered automatically before routes.
  - Atomic multi-source staging and sequential dependency installation (`server/` first, then `client/`) with separate recovery instructions if an install step fails.

---

## Supported Configurations

### Backend (`rdk create backend`)

| Architecture | Language | ORM | Database |
|---|---|---|---|
| MVC | JavaScript | Mongoose | MongoDB |
| Modular | JavaScript | Mongoose | MongoDB |
| MVC | TypeScript | Mongoose | MongoDB |
| Modular | TypeScript | Mongoose | MongoDB |
| MVC | JavaScript | Prisma 7 / 8 | PostgreSQL |
| Modular | JavaScript | Prisma 7 / 8 | PostgreSQL |
| MVC | TypeScript | Prisma 7 / 8 | PostgreSQL |
| Modular | TypeScript | Prisma 7 / 8 | PostgreSQL |

> **Backend note:** With `--language typescript`, the backend ORM defaults to Prisma (`--prisma-version` is required in `--yes` mode). Pass `--orm mongoose` explicitly to generate a Mongoose + TypeScript (MongoDB) backend.

### Frontend (`rdk create frontend`)

| Architecture | Language | Base Stack | Optional Integrations (Composable) |
|---|---|---|---|
| MVC | JavaScript (JSX) | React 19 + Vite 8 | `--router`, `--axios`, `--styling plain\|tailwind`, `--state none\|redux` |
| MVC | TypeScript (TSX) | React 19 + Vite 8 + TypeScript 6 | `--router`, `--axios`, `--styling plain\|tailwind`, `--state none\|redux` |
| Modular | JavaScript (JSX) | React 19 + Vite 8 | `--router`, `--axios`, `--styling plain\|tailwind`, `--state none\|redux` |
| Modular | TypeScript (TSX) | React 19 + Vite 8 + TypeScript 6 | `--router`, `--axios`, `--styling plain\|tailwind`, `--state none\|redux` |

> **Frontend defaults:** `--yes` uses `mvc`, `javascript`, `--styling plain`, `--state none`, and keeps `--router` and `--axios` off.

### Full-stack (`rdk create fullstack`)

| Layer | Directory & Package Name | Supported Options | Full-stack Defaults (`--yes`) |
|---|---|---|---|
| Frontend (`client/`) | `<project>-client` | MVC / Modular, JS / TS, Plain / Tailwind CSS, None / Redux, `--router`, `--axios` / `--no-axios` | `mvc`, `javascript`, `plain`, `none`, Router off, **Axios on** |
| Backend (`server/`) | `<project>-server` | MVC / Modular, JS/TS + Mongoose/MongoDB, JS/TS + Prisma 7/8 PostgreSQL, automatic `cors` | `mvc`, `javascript`, `mongoose`, `mongodb` (or `prisma` + `postgresql` when `--backend-language typescript` without `--orm`, requiring `--prisma-version` in `--yes` mode; pass `--orm mongoose` explicitly for MongoDB + TypeScript) |

> **Full-stack note:** Frontend TypeScript (`--frontend-language typescript`) does not affect backend ORM selection. Backend TypeScript defaults to Prisma (`postgresql`) and requires explicit `--orm mongoose` when selecting MongoDB.

---

## Requirements

- **RDK CLI:** Node.js `>=20.0.0` (zero external CLI dependencies)
- **Generated Mongoose backend projects:** Node.js `>=20.19.0` and a running MongoDB instance
- **Generated Prisma 7 backend projects:** Node.js `^20.19.0 || ^22.12.0 || >=24.0.0` and a running PostgreSQL instance
- **Generated Prisma 8 backend projects:** Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` and a running **PostgreSQL 15+** instance
- **Generated React frontend projects:** Node.js `^20.19.0 || >=22.12.0`
- **Generated Full-stack projects:** Satisfies both the selected frontend Node.js requirement and backend Node.js/database requirement above.

---

## Installation & Usage

### npm (Primary)

**npm (`https://registry.npmjs.org`)** is the primary public installation channel for `ravinder-devkit-cli`.

Check the active dist-tags before installing or running:

```bash
# Inspect currently published npm dist-tags
npm view ravinder-devkit-cli dist-tags

# Run with npx (latest stable tag once 0.2.0 is published)
npx ravinder-devkit-cli --help
npx ravinder-devkit-cli create fullstack my-app
npx ravinder-devkit-cli create backend my-api
npx ravinder-devkit-cli create frontend my-frontend

# Or target the beta dist-tag explicitly
npx ravinder-devkit-cli@beta --help

# Or install globally
npm install -g ravinder-devkit-cli
rdk --help
```

### Local Execution (Repository Clone)

When running from a local clone of this repository:

```bash
# Run directly with Node.js
node bin/rdk.js --help

# Or link locally and run via npx without querying npm
npm link
npx --no-install rdk --help
```

### Optional: GitHub Packages (Planned — Not Yet Available)

> **Status:** Secondary distribution via **GitHub Packages** (`https://npm.pkg.github.com`) as `@ravindermauriya/ravinder-devkit-cli` is **planned and not yet published or available**. For normal use, continue using npm (`npx ravinder-devkit-cli@beta` for pre-release builds, or `npx ravinder-devkit-cli` when a `latest` tag is available).

Unlike npm, **GitHub Packages requires authentication even to install or run public packages** (unauthenticated requests return `401 Unauthorized`). Once published, consumers using the GitHub Packages mirror will need:

1. A **Classic GitHub Personal Access Token (PAT)** with **`read:packages`** permission (**Fine-grained PATs are not supported** for this npm registry flow).
2. `NODE_AUTH_TOKEN` exported in your shell environment (for example, `export NODE_AUTH_TOKEN=<token>` in bash/zsh or `$env:NODE_AUTH_TOKEN="<token>"` in PowerShell).
3. A user-level **`~/.npmrc`** configuration mapping the `@ravindermauriya` scope to GitHub Packages (do not commit tokens to repositories):

   ```ini
   @ravindermauriya:registry=https://npm.pkg.github.com
   //npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
   ```

4. Installation or execution with the scoped package name (planned once available; append `@beta` if targeting a pre-release tag):

   ```bash
   npx @ravindermauriya/ravinder-devkit-cli --help
   # or
   npm install -g @ravindermauriya/ravinder-devkit-cli
   ```

> **Binary conflict warning:** Both `ravinder-devkit-cli` (npm) and `@ravindermauriya/ravinder-devkit-cli` (GitHub Packages) expose the same `rdk` executable. **Do not install both variants globally at the same time**, as npm will report an `rdk` binary collision.

> **Note for npm / `npx` users:** The CLI examples below show `node bin/rdk.js` for running from a local repository clone. If executing from npm, replace `node bin/rdk.js` with `npx ravinder-devkit-cli` (or `rdk` after global installation, or `npx ravinder-devkit-cli@beta` if targeting a pre-release build).

### Interactive Backend Generation

Run in a terminal (TTY) to step through project name, architecture, language, ORM, Prisma version (if Prisma), database, and confirmation prompts:

```bash
node bin/rdk.js create backend
```

### Non-Interactive (`--yes`) & CLI Flags

In non-TTY environments (or to skip prompts), pass `--yes` (`-y`):

```bash
# Default: MVC + JavaScript + Mongoose + MongoDB (creates ./my-api)
node bin/rdk.js create backend --yes

# Explicit project name + Modular + Mongoose (JavaScript)
node bin/rdk.js create backend my-api --architecture modular --yes

# Mongoose + TypeScript (MVC or Modular; explicit --orm mongoose required)
node bin/rdk.js create backend my-api --language typescript --orm mongoose --yes
node bin/rdk.js create backend my-api --architecture modular --language typescript --orm mongoose --yes

# Prisma 7 + JavaScript (MVC)
node bin/rdk.js create backend my-api --orm prisma --prisma-version 7 --yes

# --database postgresql infers --orm prisma (--prisma-version is still required with --yes)
node bin/rdk.js create backend my-api --database postgresql --prisma-version 8 --yes

# Prisma 8 + TypeScript (Modular)
node bin/rdk.js create backend my-api --architecture modular --language typescript --orm prisma --prisma-version 8 --yes

# Generate files without running npm install
node bin/rdk.js create backend my-api --architecture mvc --language typescript --orm prisma --prisma-version 7 --yes --skip-install
```

### Supported CLI Options (`rdk create backend`)

| Option | Values | Notes |
|---|---|---|
| `-y, --yes` | boolean | Skip prompts and apply defaults (required in non-TTY) |
| `--skip-install` | boolean | Generate files without running `npm install` |
| `--architecture <type>` | `mvc` (default), `modular` | Backend folder architecture (case-insensitive) |
| `--language <lang>` | `javascript` (default), `typescript` | `TypeScript` generates `NodeNext` TS (`build`, `dev`, `start`); defaults ORM to `prisma` unless `--orm mongoose` is passed |
| `--orm <orm>` | `mongoose`, `prisma` | Database ORM/ODM (`mongoose` default for JS; `prisma` default for TS or inferred from `--database postgresql`) |
| `--prisma-version <ver>` | `7`, `8` | Required when Prisma is selected in `--yes` mode |
| `--database <db>` | `mongodb`, `postgresql` | Infers `mongoose` (JS) or `prisma` when `--orm` is omitted; TS + `mongodb` requires explicit `--orm mongoose` |
| `-h, --help` | boolean | Show command usage |

### Interactive Frontend Generation

Run in a terminal (TTY) to step through project name (defaults to `my-frontend`), architecture, language, styling, state management, React Router (`y/N`), Axios (`y/N`), and confirmation prompts:

```bash
node bin/rdk.js create frontend
```

### Non-Interactive Frontend (`--yes`) & CLI Flags

In non-TTY environments (or to skip prompts), pass `--yes` (`-y`):

```bash
# Default: MVC + JavaScript + Plain CSS + Local React state (creates ./my-frontend)
node bin/rdk.js create frontend --yes

# Modular + TypeScript + Tailwind CSS v4
node bin/rdk.js create frontend my-app --architecture modular --language typescript --styling tailwind --yes

# MVC + JavaScript + React Router + Axios
node bin/rdk.js create frontend my-app --router --axios --yes

# Modular + TypeScript + Tailwind CSS v4 + Redux Toolkit + Router + Axios
node bin/rdk.js create frontend my-app --architecture modular --language typescript --styling tailwind --state redux --router --axios --yes

# Generate files without running npm install
node bin/rdk.js create frontend my-app --architecture mvc --yes --skip-install
```

### Supported CLI Options (`rdk create frontend`)

| Option | Values | Notes |
|---|---|---|
| `-y, --yes` | boolean | Skip prompts and apply defaults (required in non-TTY; name defaults to `my-frontend`) |
| `--skip-install` | boolean | Generate files without running `npm install` |
| `--architecture <type>` | `mvc` (default), `modular` | Frontend folder architecture (case-insensitive) |
| `--language <lang>` | `javascript` (default), `typescript` | Generates `.jsx`/`.js` or `.tsx`/`.ts` with strict `tsconfig.json` |
| `--styling <style>` | `plain` (default), `tailwind` | CSS setup (`tailwind` configures Tailwind CSS v4 via `@tailwindcss/vite`, case-insensitive) |
| `--state <mode>` | `none` (default), `redux` | State management (`redux` adds `@reduxjs/toolkit` and `react-redux`, case-insensitive) |
| `--router` | boolean | Include `react-router-dom` client-side routing (default: off) |
| `--axios` | boolean | Include `axios` API client, health check UI, `.env`, and `.env.example` (default: off) |
| `-h, --help` | boolean | Show command usage |

> **Flag scope:** Backend database flags (`--orm`, `--prisma-version`, `--database`) cannot be used with `create frontend`, frontend flags (`--router`, `--axios`, `--no-axios`, `--styling`, `--state`) cannot be used with `create backend`, and fullstack-specific flags (`--frontend-architecture`, `--backend-architecture`, `--frontend-language`, `--backend-language`) cannot be used with standalone `create backend` or `create frontend`.

### Interactive Full-stack Generation

Run in a terminal (TTY) to configure project name (defaults to `my-fullstack`), independent frontend/backend architecture & language, styling, state management, React Router, Axios (defaults to Yes), backend ORM/database/Prisma version, and confirmation:

```bash
node bin/rdk.js create fullstack
```

### Non-Interactive Full-stack (`--yes`) & CLI Flags

In non-TTY environments (or to skip prompts), pass `--yes` (`-y`):

```bash
# Default: MVC JS React + Axios in client/ and MVC JS Mongoose + CORS in server/ (creates ./my-fullstack)
node bin/rdk.js create fullstack --yes

# Independent frontend/backend languages and architectures with Tailwind, Redux, and Router
node bin/rdk.js create fullstack my-app --frontend-architecture modular --frontend-language typescript --styling tailwind --state redux --router --backend-architecture mvc --backend-language javascript --yes

# Shared --architecture modular + TypeScript backend with Prisma 8 (client stays JS unless --frontend-language typescript or --language typescript is set)
node bin/rdk.js create fullstack my-app --architecture modular --backend-language typescript --prisma-version 8 --yes

# TypeScript client and Mongoose + TypeScript backend (--orm mongoose required for backend TS + MongoDB)
node bin/rdk.js create fullstack my-app --frontend-language typescript --backend-language typescript --orm mongoose --yes

# Opt out of Axios in client/ and skip npm install during generation
node bin/rdk.js create fullstack my-app --no-axios --yes --skip-install
```

### Supported CLI Options (`rdk create fullstack`)

| Option | Values | Notes |
|---|---|---|
| `-y, --yes` | boolean | Skip prompts and apply defaults (required in non-TTY; name defaults to `my-fullstack`) |
| `--skip-install` | boolean | Generate files without running sequential `server/` + `client/` `npm install` |
| `--architecture <type>` | `mvc` (default), `modular` | Shared architecture shorthand for both `client/` and `server/` |
| `--frontend-architecture <type>` | `mvc`, `modular` | Overrides `--architecture` for `client/` |
| `--backend-architecture <type>` | `mvc`, `modular` | Overrides `--architecture` for `server/` |
| `--language <lang>` | `javascript` (default), `typescript` | Shared language shorthand (`typescript` applies TS to both packages; `server/` defaults to Prisma unless `--orm mongoose` is passed) |
| `--frontend-language <lang>` | `javascript`, `typescript` | Overrides `--language` for `client/` |
| `--backend-language <lang>` | `javascript`, `typescript` | Overrides `--language` for `server/` (defaults to Prisma unless `--orm mongoose` is passed) |
| `--styling <style>` | `plain` (default), `tailwind` | Frontend CSS setup in `client/` |
| `--state <mode>` | `none` (default), `redux` | Frontend state management in `client/` |
| `--orm <orm>` | `mongoose`, `prisma` | Backend ORM/ODM (`mongoose` default for JS; `prisma` default for TS or inferred from `--database postgresql`) |
| `--prisma-version <ver>` | `7`, `8` | Required when Prisma is selected/inferred in `--yes` mode |
| `--database <db>` | `mongodb`, `postgresql` | Infers `mongoose` (JS) or `prisma` when `--orm` is omitted; backend TS + `mongodb` requires explicit `--orm mongoose` |
| `--router` | boolean | Include React Router in `client/` (default: off) |
| `--axios` | boolean | Include Axios API client (`VITE_API_BASE_URL`) in `client/` (default: **on** in fullstack) |
| `--no-axios` | boolean | Disable Axios API client and `client/.env` in `client/` |
| `-h, --help` | boolean | Show command usage |

> **Flag precedence:** Specific `--frontend-*` and `--backend-*` flags override the shared `--architecture` and `--language` shorthands without raising a conflict error.

### Project Name Rules

- Lowercase letters, numbers, hyphens (`-`), underscores (`_`), or single dots (`.`).
- Must start and end with a letter or number (no spaces, paths, `..`, or leading hyphens).
- Rejects OS-reserved names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`) and reserved folder/file names (`node_modules`, `.git`, `.env`, `src`, `dist`).

---

## Generated Project Structures

### Backend Structures (`create backend`)

#### Backend MVC (`--architecture mvc`)

Separates routes, controllers, services, and data access by technical layer:

- **Mongoose (JavaScript / TypeScript):** Uses `.js` source files for JavaScript, or `.ts` source files with `tsconfig.json` (`NodeNext`), `tsc` (`npm run build`), `tsx` (`npm run dev`), `@types/express`, and `@types/node` for TypeScript (`mongoose` provides its own TypeScript types):
  ```text
  my-api/
  ├── src/
  │   ├── config/database.{js,ts}
  │   ├── controllers/
  │   │   ├── health.controller.{js,ts}
  │   │   └── user.controller.{js,ts}
  │   ├── middlewares/logger.{js,ts}
  │   ├── models/user.model.{js,ts}
  │   ├── routes/
  │   │   ├── health.routes.{js,ts}
  │   │   ├── index.{js,ts}
  │   │   └── user.routes.{js,ts}
  │   ├── services/
  │   │   ├── health.service.{js,ts}
  │   │   └── user.service.{js,ts}
  │   ├── utils/
  │   │   ├── AppError.{js,ts}
  │   │   └── asyncHandler.{js,ts}
  │   └── index.{js,ts}
  ├── .env
  ├── .env.example
  ├── .gitignore
  ├── package.json
  ├── tsconfig.json         # (TypeScript only)
  └── README.md
  ```
- **Prisma 7 (JavaScript / TypeScript):** Replaces `src/models/` with `prisma/schema.prisma` and `prisma.config.mjs` (JS) or `prisma.config.ts` + `tsconfig.json` (TS), and uses `.ts` source files when `--language typescript` is chosen.
- **Prisma 8 (JavaScript / TypeScript):** Replaces `src/models/` with `prisma.config.ts` and `src/prisma/` (`contract.prisma`, `contract.json`, `contract.d.ts`, `db.{js,ts}`), plus `tsconfig.json` and `.ts` source files for TypeScript.

#### Backend Modular (`--architecture modular`)

Groups feature logic by domain module under `src/modules/user/` with inline health routes in `src/index.{js,ts}`:

- **Mongoose (JavaScript / TypeScript):** Uses `.js` source files for JavaScript, or `.ts` source files with `tsconfig.json` (`NodeNext`), `npm run build` (`tsc`), and `tsx` (`npm run dev`) for TypeScript:
  ```text
  my-api/
  ├── src/
  │   ├── config/database.{js,ts}
  │   ├── middlewares/logger.{js,ts}
  │   ├── modules/user/
  │   │   ├── user.controller.{js,ts}
  │   │   ├── user.model.{js,ts}
  │   │   ├── user.routes.{js,ts}
  │   │   └── user.service.{js,ts}
  │   ├── utils/asyncHandler.{js,ts}
  │   └── index.{js,ts}
  ├── .env
  ├── .env.example
  ├── .gitignore
  ├── package.json
  ├── tsconfig.json         # (TypeScript only)
  └── README.md
  ```
- **Prisma 7 (JavaScript / TypeScript):** Omits `user.model.*`, adds `prisma/schema.prisma` and `prisma.config.{mjs,ts}` (plus `tsconfig.json` for TypeScript).
- **Prisma 8 (JavaScript / TypeScript):** Omits `user.model.*`, adds `prisma.config.ts` and `src/prisma/` (`contract.prisma`, `contract.json`, `contract.d.ts`, `db.{js,ts}`), plus `tsconfig.json` for TypeScript.

### Frontend Structures (`create frontend`)

All frontend projects install `react` (`19.3.1`), `react-dom` (`19.3.1`), `vite` (`8.4.6`), and `@vitejs/plugin-react` (`6.4.0`). Optional dependencies are included **only** when their option is selected:
- **TypeScript (`--language typescript`):** Adds `typescript` (`6.0.3`), `@types/react` (`19.3.4`), `@types/react-dom` (`19.3.0`), and a single strict `tsconfig.json` (while keeping `vite.config.js`).
- **Tailwind CSS v4 (`--styling tailwind`):** Adds `tailwindcss` (`4.3.5`) and `@tailwindcss/vite` (`4.3.5`), registers `@tailwindcss/vite` in `vite.config.js`, and configures `src/index.css` with `@import "tailwindcss";` and `@layer base` defaults (no `tailwind.config.js` or `postcss.config.js`).
- **React Router (`--router`):** Adds `react-router-dom` (`7.18.8`) with `/`, `/about`, Navbar links, and unknown-route fallback.
- **Axios (`--axios`):** Adds `axios` (`1.23.0`), `.env` + `.env.example` (`VITE_API_BASE_URL=http://localhost:5000/api`), API health-check UI with loading/error/retry handling, and `src/vite-env.d.ts` (TypeScript only). Non-Axios projects do not create `.env` or `.env.example`.
- **Redux Toolkit (`--state redux`):** Adds `@reduxjs/toolkit` (`2.17.0`) and `react-redux` (`9.3.3`), wraps the app in `<Provider store={store}>` in `src/main.{jsx,tsx}`, and demonstrates shared counter state across two components (`Home`/`Counter` dispatches `increment`/`reset`; `App` header displays the count without Router, or `Navbar` displays it with Router).

#### Frontend MVC (`--architecture mvc`)

Core starter (`--language javascript`, `plain`, `none`):

```text
my-frontend/
├── src/
│   ├── pages/
│   │   └── Home.jsx        # (.tsx with TypeScript)
│   ├── App.jsx             # (.tsx with TypeScript)
│   ├── index.css
│   └── main.jsx            # (.tsx with TypeScript)
├── .gitignore
├── index.html
├── package.json
├── README.md
└── vite.config.js
```

Optional overlays added only when enabled:
- **`--language typescript`:** Adds `tsconfig.json` (plus `src/vite-env.d.ts` when `--axios` is enabled).
- **`--router`:** Adds `src/layouts/MainLayout.{jsx,tsx}`, `src/components/Navbar.{jsx,tsx}`, `src/routes/AppRoutes.{jsx,tsx}`, and `src/pages/About.{jsx,tsx}`.
- **`--axios`:** Adds `src/services/api.{js,ts}`, `.env`, and `.env.example` (plus health check UI in `Home`).
- **`--state redux`:** Adds `src/store/store.{js,ts}` and `src/store/counterSlice.{js,ts}`.

#### Frontend Modular (`--architecture modular`)

Organizes features under `src/modules/` and shared code flatly in `src/shared/` using direct imports (no barrel `index.js`/`index.ts` files).

Core starter (`--language javascript`, `plain`, `none`):

```text
my-frontend/
├── src/
│   ├── modules/
│   │   └── counter/
│   │       └── Counter.jsx # (.tsx with TypeScript)
│   ├── App.jsx             # (.tsx with TypeScript)
│   ├── index.css
│   └── main.jsx            # (.tsx with TypeScript)
├── .gitignore
├── index.html
├── package.json
├── README.md
└── vite.config.js
```

Optional overlays added only when enabled:
- **`--language typescript`:** Adds `tsconfig.json` (plus `src/vite-env.d.ts` when `--axios` is enabled).
- **`--router`:** Adds `src/shared/MainLayout.{jsx,tsx}`, `src/shared/Navbar.{jsx,tsx}`, `src/routes/AppRoutes.{jsx,tsx}`, and `src/modules/about/About.{jsx,tsx}`.
- **`--axios`:** Adds `src/shared/api.{js,ts}`, `src/modules/health/HealthCheck.{jsx,tsx}`, `.env`, and `.env.example`.
- **`--state redux`:** Adds `src/shared/store.{js,ts}` and `src/modules/counter/counterSlice.{js,ts}`.

### Full-stack Structure (`create fullstack`)

```text
my-fullstack/
├── client/                  # React + Vite package ("my-fullstack-client")
│   ├── src/
│   ├── .env                 # Created when Axios is enabled (VITE_API_BASE_URL=http://localhost:5000/api)
│   ├── .env.example         # Created when Axios is enabled
│   ├── .gitignore
│   └── package.json
├── server/                  # Express API package ("my-fullstack-server", CORS enabled)
│   ├── src/
│   ├── .env                 # Preconfigured with PORT=5000, CORS_ORIGIN=http://localhost:5173, and DB URI
│   ├── .env.example
│   ├── .gitignore
│   └── package.json
├── .gitignore
├── package.json             # Private root helper scripts using `npm --prefix` (no workspaces/concurrently)
└── README.md
```

- **CORS & Environment Wiring:** `server/src/index.{js,ts}` enables `cors` before JSON parsing and routes (`process.env.CORS_ORIGIN?.trim() || "http://localhost:5173"`). Unless `--no-axios` is passed, `client/.env` configures `VITE_API_BASE_URL=http://localhost:5000/api`.
- **Sequential Installation & Recovery:** During generation without `--skip-install`, RDK installs `server/` dependencies first and `client/` dependencies second (never the root). If an install fails, generated files are preserved and separate `npm --prefix server install` / `npm --prefix client install` recovery commands are printed.

---

## Running a Generated Project

### Backend (`my-api`)

1. **Enter the generated project directory:**

   ```bash
   cd my-api
   ```

2. **Install dependencies (only if `--skip-install` was used):**

   ```bash
   npm install
   ```

   - Prisma 7 projects automatically run `prisma generate` via `postinstall`.
   - Prisma 8 projects automatically run `prisma contract emit` via `postinstall`.

3. **Configure `.env`:**

   `.env` and `.env.example` are created automatically:
   - **Mongoose:** `PORT=5000`, `NODE_ENV=development`, `MONGODB_URI=mongodb://localhost:27017/rdk`
   - **Prisma 7/8:** `PORT=5000`, `NODE_ENV=development`, `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/rdk`

4. **Database setup (Prisma only):**

   - **Prisma 7:**
     ```bash
     npm run db:migrate      # Apply dev migrations and regenerate client
     # Additional scripts: npm run db:generate, npm run db:deploy
     ```
   - **Prisma 8 (PostgreSQL 15+):**
     ```bash
     npm run db:init         # Initialize database and apply initial schema
     # Additional scripts: npm run db:emit, npm run db:plan, npm run db:migrate, npm run db:verify
     ```

5. **Start the server:**

   ```bash
   # Development mode (auto-reloads via node --watch for JS, tsx watch for TS)
   npm run dev

   # TypeScript production build (required before npm start on TS projects)
   npm run build

   # Production / standard start
   npm start
   ```

#### Generated Backend Endpoints & Response Contract

- **Health endpoints:**
  - `GET /api/health/live` — Process liveness probe (`200 OK`)
  - `GET /api/health` — Database readiness probe (`200 OK` when connected, `503 Service Unavailable` when disconnected)
- **User CRUD endpoints:**
  - `GET /api/users` — List all users (`200`)
  - `GET /api/users/:id` — Get one user by ID (`200`, `400` on invalid ID, `404` if missing)
  - `POST /api/users` — Create user (`201`, `400` on validation error, `409` on duplicate email)
  - `PATCH /api/users/:id` — Update `name` and/or `email` (`200`, `400` on invalid ID/empty update/validation error, `404` if missing, `409` on duplicate email)
  - `DELETE /api/users/:id` — Delete user (`200` returning `{ id, deleted: true }`, `400` on invalid ID, `404` if missing)
- **Common JSON envelope across all 12 combinations:**
  - Success: `{ "status": "ok", "data": ... }`
  - Error (`4xx` / `5xx`, including unmatched `404` routes): `{ "status": "error", "message": "..." }` (no stack traces leaked in responses)

### Frontend (`my-frontend`)

1. **Enter the generated project directory:**

   ```bash
   cd my-frontend
   ```

2. **Install dependencies (only if `--skip-install` was used):**

   ```bash
   npm install
   ```

3. **Configure environment (only when `--axios` was selected):**

   `.env` and `.env.example` include `VITE_API_BASE_URL=http://localhost:5000/api` to point at an API server such as an RDK backend.

4. **Run Vite scripts:**

   ```bash
   # Start development server
   npm run dev

   # TypeScript type check (TS projects only; runs tsc --noEmit)
   npm run typecheck

   # Production build (vite build for JS; tsc --noEmit && vite build for TS)
   npm run build

   # Preview the production build locally
   npm run preview
   ```

### Full-stack (`my-fullstack`)

1. **Enter the repository directory and install dependencies (if `--skip-install` was used):**

   ```bash
   cd my-fullstack
   npm run install:all
   ```

   *(Runs `npm --prefix server install && npm --prefix client install`.)*

2. **Review environment files:**

   - `server/.env`: `PORT=5000`, `CORS_ORIGIN=http://localhost:5173`, and `MONGODB_URI` (Mongoose) or `DATABASE_URL` (Prisma).
   - `client/.env`: `VITE_API_BASE_URL=http://localhost:5000/api` (omitted when `--no-axios` is used).

3. **Prepare the database (Prisma backends only):**

   ```bash
   # Prisma 7
   npm --prefix server run db:migrate

   # Prisma 8 (PostgreSQL 15+)
   npm --prefix server run db:init
   ```

4. **Start backend and frontend development servers in two separate terminals:**

   ```bash
   # Terminal 1 — API server on http://localhost:5000
   npm run server

   # Terminal 2 — Vite dev server on http://localhost:5173
   npm run client
   ```

   > `npm run dev` runs `npm --prefix server run dev && npm --prefix client run dev` sequentially without extra dependencies; use separate terminals for concurrent development.

5. **Typecheck and build:**

   ```bash
   # Client TypeScript typecheck (TypeScript frontends only)
   npm run typecheck:client

   # Build server (when server is TypeScript) and client
   npm run build
   ```

---

## Limitations & Current Scope

- **PostgreSQL live runtime verification (Backend):** Generated Prisma 7 and Prisma 8 templates are verified via generator tests, `npm install`, schema/contract generation (`prisma generate` / `prisma contract emit`), TypeScript builds, and mocked ORM/DB runtime tests; live end-to-end execution against a running PostgreSQL server has not been verified in this workspace yet. Live compilation, MongoDB startup/CRUD, HTTP endpoints, and CORS behavior have been verified against generated Mongoose (JavaScript and TypeScript) backend and full-stack projects.

---

## Testing

Run the RDK test suite from the repository root:

```bash
npm test
```

---

## License & Attribution

- **License:** [Apache License 2.0](LICENSE) (`Apache-2.0`) — Copyright 2026 **Ravinder Mauriya**. See [NOTICE](NOTICE) for attribution notices.
- **Generated Projects:** Projects generated by RDK have no runtime dependency on RDK (`ravinder-devkit-cli`) and can be freely customized and used for personal, open-source, or commercial purposes. Applicable third-party licenses and obligations for installed dependencies (such as Express, Mongoose, Prisma, React, Vite, Tailwind CSS, Redux Toolkit, TypeScript, and their transitive dependencies) continue to apply.

## Project Documentation & Governance

- [CHANGELOG.md](CHANGELOG.md) — Unreleased changes and version history
- [CONTRIBUTING.md](CONTRIBUTING.md) — Setup, test workflow, and pull request guidelines
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — Community standards (Contributor Covenant v2.1)
- [SECURITY.md](SECURITY.md) — Vulnerability reporting policy
- [RELEASE.md](RELEASE.md) — Maintainer release workflow and checklist

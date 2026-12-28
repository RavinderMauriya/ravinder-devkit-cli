# Ravinder DevKit (RDK)

**Ravinder DevKit (`ravinder-devkit-cli`)** is a developer-friendly CLI that generates clean, ready-to-run Express 5 backend and React + Vite frontend boilerplates.

Generated projects are built for a Vite-like developer experience:
- **Clean and readable code** using natural Express and React flow.
- **Minimal abstractions and dependencies** with zero unnecessary wrappers, barrel files, or base classes.
- **Easy customization** so you can edit, extend, or remove any part of the generated project.
- **Independent at runtime** — generated projects have no dependency on RDK (`ravinder-devkit-cli`).

> **Current status:** `backend` (Express 5 + Mongoose / Prisma 7 / Prisma 8) and `frontend` (React 19 + Vite 8 across MVC and Modular, JavaScript and TypeScript, with optional React Router, Axios, Tailwind CSS v4, and Redux Toolkit) generators are implemented. `fullstack` is not implemented yet.

---

## Currently Implemented Features

- Interactive terminal prompt flows (`rdk create backend`, `rdk create frontend`) and non-interactive flag mode (`--yes`, `--skip-install`).
- Destination safety validation (rejects path traversal, Windows/project reserved names, non-empty targets, file collisions, and symbolic links) with atomic staging and rollback.
- **Backend (`create backend`):**
  - Fail-fast database connection checks before binding the HTTP server, plus graceful `SIGINT`/`SIGTERM` shutdown.
  - Common JSON API contract across all 10 backend combinations (`{ status: "ok", data }` on success; `{ status: "error", message }` on `4xx`/`5xx` without leaking stack traces).
  - Health & liveness endpoints (`GET /api/health/live`, `GET /api/health`) and full User CRUD (`GET /api/users`, `GET /api/users/:id`, `POST /api/users`, `PATCH /api/users/:id`, `DELETE /api/users/:id`).
- **Frontend (`create frontend`):**
  - React 19 + Vite 8 templates in MVC (`src/pages/`, `src/components/`, `src/layouts/`, `src/routes/`, `src/services/`, `src/store/`) and Modular (`src/modules/`, flat `src/shared/`, `src/routes/`) architectures across JavaScript (JSX) and TypeScript (TSX).
  - Independent composition of optional integrations: React Router (`--router`), Axios (`--axios` with `.env` / `.env.example` and health-check integration), Tailwind CSS v4 (`--styling tailwind`), and Redux Toolkit (`--state redux` with shared counter state).

---

## Supported Configurations

### Backend (`rdk create backend`)

| Architecture | Language | ORM | Database |
|---|---|---|---|
| MVC | JavaScript | Mongoose | MongoDB |
| Modular | JavaScript | Mongoose | MongoDB |
| MVC | JavaScript | Prisma 7 / 8 | PostgreSQL |
| Modular | JavaScript | Prisma 7 / 8 | PostgreSQL |
| MVC | TypeScript | Prisma 7 / 8 | PostgreSQL |
| Modular | TypeScript | Prisma 7 / 8 | PostgreSQL |

> **Backend note:** TypeScript is currently supported only with Prisma (`--orm prisma` or `--database postgresql`), not with Mongoose.

### Frontend (`rdk create frontend`)

| Architecture | Language | Base Stack | Optional Integrations (Composable) |
|---|---|---|---|
| MVC | JavaScript (JSX) | React 19 + Vite 8 | `--router`, `--axios`, `--styling plain\|tailwind`, `--state none\|redux` |
| MVC | TypeScript (TSX) | React 19 + Vite 8 + TypeScript 6 | `--router`, `--axios`, `--styling plain\|tailwind`, `--state none\|redux` |
| Modular | JavaScript (JSX) | React 19 + Vite 8 | `--router`, `--axios`, `--styling plain\|tailwind`, `--state none\|redux` |
| Modular | TypeScript (TSX) | React 19 + Vite 8 + TypeScript 6 | `--router`, `--axios`, `--styling plain\|tailwind`, `--state none\|redux` |

> **Frontend defaults:** `--yes` uses `mvc`, `javascript`, `--styling plain`, `--state none`, and keeps `--router` and `--axios` off.

---

## Requirements

- **RDK CLI:** Node.js `>=20.0.0` (zero external CLI dependencies)
- **Generated Mongoose backend projects:** Node.js `>=20.19.0` and a running MongoDB instance
- **Generated Prisma 7 backend projects:** Node.js `^20.19.0 || ^22.12.0 || >=24.0.0` and a running PostgreSQL instance
- **Generated Prisma 8 backend projects:** Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` and a running **PostgreSQL 15+** instance
- **Generated React frontend projects:** Node.js `^20.19.0 || >=22.12.0`

---

## Installation & Usage

### npm (Primary)

**npm (`https://registry.npmjs.org`)** is the primary public installation channel for `ravinder-devkit-cli`.

Current `0.x` pre-release builds use the **`beta` dist-tag** (`@beta`). Check which dist-tags are currently published before running or installing:

```bash
# Inspect currently published npm dist-tags (do not assume latest exists yet)
npm view ravinder-devkit-cli dist-tags

# Pre-release usage (known beta dist-tag path)
npx ravinder-devkit-cli@beta --help
npx ravinder-devkit-cli@beta create backend my-api
npx ravinder-devkit-cli@beta create frontend my-frontend

# Or install the pre-release globally
npm install -g ravinder-devkit-cli@beta
rdk --help

# When a version is published under the latest dist-tag, unqualified commands resolve latest:
npx ravinder-devkit-cli create backend my-api
npx ravinder-devkit-cli create frontend my-frontend
npm install -g ravinder-devkit-cli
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

> **Note for npm / `npx` users:** The CLI examples below show `node bin/rdk.js` for running from a local repository clone. If executing from npm, replace `node bin/rdk.js` with `npx ravinder-devkit-cli@beta` (or `npx ravinder-devkit-cli` when a `latest` tag is published, or `rdk` after global installation).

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

# Explicit project name + Modular + Mongoose
node bin/rdk.js create backend my-api --architecture modular --yes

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
| `--language <lang>` | `javascript` (default), `typescript` | `typescript` is supported with Prisma only |
| `--orm <orm>` | `mongoose` (default), `prisma` | Database ORM/ODM |
| `--prisma-version <ver>` | `7`, `8` | Required when Prisma is selected in `--yes` mode |
| `--database <db>` | `mongodb`, `postgresql` | Infers `mongoose` or `prisma` when `--orm` is omitted |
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

> **Flag scope:** Backend flags (`--orm`, `--prisma-version`, `--database`) cannot be used with `create frontend`, and frontend flags (`--router`, `--axios`, `--styling`, `--state`) cannot be used with `create backend`.

### Project Name Rules

- Lowercase letters, numbers, hyphens (`-`), underscores (`_`), or single dots (`.`).
- Must start and end with a letter or number (no spaces, paths, `..`, or leading hyphens).
- Rejects OS-reserved names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`) and reserved folder/file names (`node_modules`, `.git`, `.env`, `src`, `dist`).

---

## Generated Project Structures

### Backend Structures (`create backend`)

#### Backend MVC (`--architecture mvc`)

Separates routes, controllers, services, and data access by technical layer:

- **Mongoose (JavaScript):**
  ```text
  my-api/
  ├── src/
  │   ├── config/database.js
  │   ├── controllers/
  │   │   ├── health.controller.js
  │   │   └── user.controller.js
  │   ├── middlewares/logger.js
  │   ├── models/user.model.js
  │   ├── routes/
  │   │   ├── health.routes.js
  │   │   ├── index.js
  │   │   └── user.routes.js
  │   ├── services/
  │   │   ├── health.service.js
  │   │   └── user.service.js
  │   ├── utils/
  │   │   ├── AppError.js
  │   │   └── asyncHandler.js
  │   └── index.js
  ├── .env
  ├── .env.example
  ├── .gitignore
  ├── package.json
  └── README.md
  ```
- **Prisma 7 (JavaScript / TypeScript):** Replaces `src/models/` with `prisma/schema.prisma` and `prisma.config.mjs` (JS) or `prisma.config.ts` + `tsconfig.json` (TS), and uses `.ts` source files when `--language typescript` is chosen.
- **Prisma 8 (JavaScript / TypeScript):** Replaces `src/models/` with `prisma.config.ts` and `src/prisma/` (`contract.prisma`, `contract.json`, `contract.d.ts`, `db.{js,ts}`), plus `tsconfig.json` and `.ts` source files for TypeScript.

#### Backend Modular (`--architecture modular`)

Groups feature logic by domain module under `src/modules/user/` with inline health routes in `src/index.{js,ts}`:

- **Mongoose (JavaScript):**
  ```text
  my-api/
  ├── src/
  │   ├── config/database.js
  │   ├── middlewares/logger.js
  │   ├── modules/user/
  │   │   ├── user.controller.js
  │   │   ├── user.model.js
  │   │   ├── user.routes.js
  │   │   └── user.service.js
  │   ├── utils/asyncHandler.js
  │   └── index.js
  ├── .env
  ├── .env.example
  ├── .gitignore
  ├── package.json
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
- **Common JSON envelope across all 10 combinations:**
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

---

## Limitations & Current Scope

- **Fullstack not available yet:** `rdk create fullstack` currently exits `1` with an explanatory message.
- **TypeScript + Mongoose (Backend):** Not supported in the current release (use JavaScript with Mongoose, or TypeScript with Prisma 7/8).
- **PostgreSQL live runtime verification (Backend):** Generated Prisma 7 and Prisma 8 templates are verified via generator tests, TypeScript builds, and mocked ORM/DB runtime tests; live end-to-end execution against a running PostgreSQL server has not been verified in this workspace yet.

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

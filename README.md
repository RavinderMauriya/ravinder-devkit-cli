# Ravinder DevKit (RDK)

**Ravinder DevKit (`ravinder-devkit-cli`)** is a developer-friendly CLI that generates clean, ready-to-run Express 5 backend boilerplates.

Generated projects are built for a Vite-like developer experience:
- **Clean and readable code** using natural Express flow.
- **Minimal abstractions and dependencies** with zero unnecessary wrappers or base classes.
- **Easy customization** so you can edit, extend, or remove any part of the generated backend.
- **Independent at runtime** — generated projects have no dependency on RDK (`ravinder-devkit-cli`).

> **Current status:** Backend generation is implemented across Express 5 + Mongoose (MongoDB) and Express 5 + Prisma 7 / Prisma 8 (PostgreSQL). `frontend` and `fullstack` generators are not implemented yet.

---

## Currently Implemented Features

- Interactive terminal prompt flow (`rdk create backend`) and non-interactive flag mode (`--yes`, `--skip-install`).
- Destination safety validation (rejects path traversal, Windows/project reserved names, non-empty targets, file collisions, and symbolic links) with atomic staging and rollback.
- Fail-fast database connection checks before binding the HTTP server, plus graceful `SIGINT`/`SIGTERM` shutdown.
- Common JSON API contract across all 10 backend combinations (`{ status: "ok", data }` on success; `{ status: "error", message }` on `4xx`/`5xx` without leaking stack traces).
- Health & liveness endpoints (`GET /api/health/live`, `GET /api/health`) and full User CRUD (`GET /api/users`, `GET /api/users/:id`, `POST /api/users`, `PATCH /api/users/:id`, `DELETE /api/users/:id`).

---

## Supported Configurations

| Architecture | Language | ORM | Database |
|---|---|---|---|
| MVC | JavaScript | Mongoose | MongoDB |
| Modular | JavaScript | Mongoose | MongoDB |
| MVC | JavaScript | Prisma 7 / 8 | PostgreSQL |
| Modular | JavaScript | Prisma 7 / 8 | PostgreSQL |
| MVC | TypeScript | Prisma 7 / 8 | PostgreSQL |
| Modular | TypeScript | Prisma 7 / 8 | PostgreSQL |

> **Note:** TypeScript is currently supported only with Prisma (`--orm prisma` or `--database postgresql`), not with Mongoose.

---

## Requirements

- **RDK CLI:** Node.js `>=20.0.0` (zero external CLI dependencies)
- **Generated Mongoose projects:** Node.js `>=20.19.0` and a running MongoDB instance
- **Generated Prisma 7 projects:** Node.js `^20.19.0 || ^22.12.0 || >=24.0.0` and a running PostgreSQL instance
- **Generated Prisma 8 projects:** Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` and a running **PostgreSQL 15+** instance

---

## Installation & Usage

### Local Execution & `npx`

When running from a local clone of this repository:

```bash
# Run directly with Node.js
node bin/rdk.js --help

# Or link locally and run via npx without querying npm
npm link
npx --no-install rdk --help
```

> **Pre-release note:** `package.json` currently sets `"private": true` while the repository is prepared for public release. Once published to npm, `npx ravinder-devkit-cli ...` (or `rdk ...` if installed globally) resolves the CLI directly.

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

### Project Name Rules

- Lowercase letters, numbers, hyphens (`-`), underscores (`_`), or single dots (`.`).
- Must start and end with a letter or number (no spaces, paths, `..`, or leading hyphens).
- Rejects OS-reserved names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`) and reserved folder/file names (`node_modules`, `.git`, `.env`, `src`, `dist`).

---

## Generated Project Structures

### MVC Structure (`--architecture mvc`)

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

### Modular Structure (`--architecture modular`)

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

---

## Running a Generated Project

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

### Generated API Endpoints & Response Contract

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

---

## Limitations & Current Scope

- **Frontend & Fullstack not available yet:** `rdk create frontend` and `rdk create fullstack` currently exit `1` with an explanatory message.
- **TypeScript + Mongoose:** Not supported in the current release (use JavaScript with Mongoose, or TypeScript with Prisma 7/8).
- **PostgreSQL live runtime verification:** Generated Prisma 7 and Prisma 8 templates are verified via generator tests, TypeScript builds, and mocked ORM/DB runtime tests; live end-to-end execution against a running PostgreSQL server has not been verified in this workspace yet.

---

## Testing

Run the RDK test suite from the repository root:

```bash
npm test
```

---

## License & Attribution

- **License:** [Apache License 2.0](LICENSE) (`Apache-2.0`) — Copyright 2026 **Ravinder Mauriya**. See [NOTICE](NOTICE) for attribution notices.
- **Generated Projects:** Projects generated by RDK have no runtime dependency on RDK (`ravinder-devkit-cli`) and can be freely customized and used for personal, open-source, or commercial purposes. Applicable third-party licenses and obligations for installed dependencies (such as Express, Mongoose, Prisma, TypeScript, and their transitive dependencies) continue to apply.

## Project Documentation & Governance

- [CHANGELOG.md](CHANGELOG.md) — Unreleased changes and version history
- [CONTRIBUTING.md](CONTRIBUTING.md) — Setup, test workflow, and pull request guidelines
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — Community standards (Contributor Covenant v2.1)
- [SECURITY.md](SECURITY.md) — Vulnerability reporting policy
- [RELEASE.md](RELEASE.md) — Maintainer release workflow and checklist

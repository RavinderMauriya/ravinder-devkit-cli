# Changelog

All notable changes to **Ravinder DevKit (RDK)** (`ravinder-devkit-cli`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-31

### Added
- Stable `1.0.0` release consolidating the Express 5 backend (MVC and Modular), React 19 + Vite 8 frontend (MVC and Modular with optional Tailwind CSS v4, Redux Toolkit, React Router, and Axios), and full-stack (`rdk create fullstack`) generators.
- Express 5 Mongoose + TypeScript (`NodeNext`, strict `tsconfig.json`) templates across both MVC (`19` files) and Modular (`14` files) architectures, with `build` (`tsc`), `start` (`node dist/index.js`), and `dev` (`tsx watch src/index.ts`) scripts and built-in Mongoose TypeScript types (no `@types/mongoose`).
- Full-stack (`rdk create fullstack`) support for Mongoose + TypeScript `server/` packages (`--backend-language typescript --orm mongoose`) with conditional `cors` (`2.8.6`) and `@types/cors` (`2.8.19`) configuration.

### Changed
- Promoted package metadata and documentation (`package.json`, `README.md`, `RELEASE.md`, `CONTRIBUTING.md`, `SECURITY.md`) from `0.2.0` (`0.x`) to stable `1.0.0`.
- Replaced `execFile` buffering in `installDependencies()` with `spawn`-based live `stdout`/`stderr` streaming, preserving Windows `npm_execpath` and constant `cmd.exe` (`npm install`) handling, setting non-TTY `stdin` to `"ignore"`, and removing the `1 MiB` output buffer ceiling.
- Updated backend and fullstack CLI validation, interactive prompts, and help output to allow Mongoose with backend TypeScript when `--orm mongoose` is explicitly chosen, while preserving existing TypeScript + Prisma defaults when `--orm` is omitted.

### Fixed
- Validated supplied partial backend flags and target directory safety rules in `handleBackendCreate()` before non-TTY checks so invalid options and non-empty directory collisions surface specific errors consistently with `create frontend` and `create fullstack`.
- Isolated CLI test subprocess execution under `tests/mybed/` with `try`/`finally` cleanup and `--skip-install` safeguards to prevent accidental project creation or dependency installs in the repository root.

## [0.2.0] - 2026-12-29

### Added
- React + Vite frontend generator (`rdk create frontend`) supporting MVC and Modular architectures in JavaScript (JSX) and TypeScript (TSX), with optional React Router (`--router`), Axios (`--axios`), Tailwind CSS v4 (`--styling tailwind`), and Redux Toolkit (`--state redux`).
- Express 5 backend Prisma 7 and Prisma 8 (PostgreSQL) support across MVC and Modular architectures in JavaScript and TypeScript (`NodeNext`).
- Full-stack generator (`rdk create fullstack`) producing independent `client/` (`<project>-client`) and `server/` (`<project>-server`) packages coordinated by a private root `package.json` using `npm --prefix` scripts (no npm workspaces or `concurrently`).
- Independent full-stack flags (`--frontend-architecture`, `--backend-architecture`, `--frontend-language`, `--backend-language`) overriding shared `--architecture` and `--language` shorthands.
- Preconfigured full-stack client-server integration: Axios enabled by default (`VITE_API_BASE_URL=http://localhost:5000/api`) with `--no-axios` opt-out, plus conditional `cors` (`2.8.6`) and `@types/cors` (`2.8.19`) across all 10 backend templates (`CORS_ORIGIN=http://localhost:5173`).
- Multi-source atomic staging and rollback (`generateProjectFromSources`) and sequential dependency installation (`server/` then `client/`) with generated-file preservation and separate recovery commands on failure.

### Changed
- Updated CLI `--help`, `create --help`, validation, and `package.json` metadata (`0.2.0`) to reflect Express backend, React + Vite frontend, and full-stack generation.
- Preserved standalone frontend and backend generator defaults (including omitting `cors` on standalone `create backend` projects and keeping Axios off by default in `create frontend`).

### Fixed
- Renamed all 14 standalone template `.gitignore` files (plus the fullstack root template) to `gitignore.tmpl` and mapped `gitignore.tmpl` -> `.gitignore` in `resolveTargetRelativePath()` so packed npm tarballs generate `.gitignore` reliably in all scaffolded projects.
- Corrected fullstack root `README.md` step numbering (`1.`–`4.`), conditional `npm run typecheck:client` documentation, and case-normalized programmatic `promptFullstackOptions` ORM/database filtering.

## [0.2.0-beta] - 2026-12-28

### Added
- Express 5 backend generator (`rdk create backend`) supporting MVC and Modular architectures.
- Mongoose (MongoDB) JavaScript templates with full User CRUD (`GET`, `GET /:id`, `POST`, `PATCH /:id`, `DELETE /:id`) and health/readiness endpoints (`/api/health/live`, `/api/health`).
- Prisma 7 and Prisma 8 (PostgreSQL) backend templates for both MVC and Modular architectures in JavaScript and TypeScript (`NodeNext`).
- React + Vite frontend generator (`rdk create frontend`) supporting MVC (`src/pages/`, `src/layouts/`, `src/components/`, `src/routes/`, `src/services/`, `src/store/`) and Modular (`src/modules/`, flat `src/shared/`, `src/routes/`) architectures across JavaScript (JSX) and TypeScript (TSX).
- Optional React frontend integrations with independent composition across all combinations:
  - Client-side routing via `--router` (`react-router-dom`) with Home, About, navbar navigation, and unknown-route fallback.
  - HTTP client setup via `--axios` (`axios`) with environment variables (`.env`, `.env.example`), health-check UI integration, and graceful offline error/retry handling.
  - Tailwind CSS v4 styling via `--styling plain|tailwind` (`tailwindcss` + `@tailwindcss/vite`, preserving `plain` CSS as the default).
  - Redux Toolkit state management via `--state none|redux` (`@reduxjs/toolkit` + `react-redux`, preserving `none` as the default) with shared counter state across components and `<Provider store={store}>` root wiring.
- TypeScript frontend configuration using a single strict `tsconfig.json`, `tsc --noEmit` typecheck script, and Vite 8 build pipeline.
- Interactive CLI prompt flows for both `backend` and `frontend` generators alongside non-interactive `--yes` and `--skip-install` modes with destination safety checks, atomic staging, and rollback protection.
- Unified JSON response contract (`{ status: "ok", data }` and `{ status: "error", message }`) across all 10 backend template combinations.
- Automated test suite via Node.js test runner (`npm test`).
- Repository release guide (`RELEASE.md`) and Apache 2.0 open-source governance documentation (`LICENSE`, `NOTICE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`).

### Changed
- Updated npm package metadata (`description` and `keywords`) to reflect both Express backend and React + Vite frontend generation.
- Inferred `--orm prisma` automatically when `--database postgresql` is passed (and `--orm mongoose` for `--database mongodb`), while preserving explicit conflict checks and `--prisma-version` requirements in `--yes` mode.
- Preserved full backward compatibility for existing backend generation and all `state=none` / `plain` CSS frontend defaults.
- Kept `rdk create fullstack` exiting non-zero with clear "not implemented yet" guidance until fullstack generation is built in a future phase.

### Fixed
- Rejected reserved directory/file names (`node_modules`, `.git`, `.env`, `src`, `dist`) and surfaced clear validation errors for leading-hyphen project names.
- Normalized supported CLI enum flags (`--architecture`, `--language`, `--orm`, `--database`) case-insensitively before validation.

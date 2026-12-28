# Changelog

All notable changes to **Ravinder DevKit (RDK)** (`ravinder-devkit-cli`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

# Changelog

All notable changes to **Ravinder DevKit (RDK)** (`ravinder-devkit-cli`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Express 5 backend generator (`rdk create backend`) supporting MVC and Modular architectures.
- Mongoose (MongoDB) JavaScript templates with full User CRUD (`GET`, `GET /:id`, `POST`, `PATCH /:id`, `DELETE /:id`) and health/readiness endpoints (`/api/health/live`, `/api/health`).
- Prisma 7 and Prisma 8 (PostgreSQL) backend templates for both MVC and Modular architectures in JavaScript and TypeScript (`NodeNext`).
- Interactive CLI prompt workflow and non-interactive `--yes` / `--skip-install` mode with destination safety checks, atomic staging, and rollback protection.
- Unified JSON response contract (`{ status: "ok", data }` and `{ status: "error", message }`) across all 10 backend template combinations.
- Automated test suite via Node.js test runner (`npm test`).
- Repository release guide (`RELEASE.md`) and Apache 2.0 open-source governance documentation (`LICENSE`, `NOTICE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`).

### Changed
- Inferred `--orm prisma` automatically when `--database postgresql` is passed (and `--orm mongoose` for `--database mongodb`), while preserving explicit conflict checks and `--prisma-version` requirements in `--yes` mode.
- Updated `create frontend` and `create fullstack` commands to exit non-zero with clear "not implemented yet" guidance instead of reporting success.

### Fixed
- Rejected reserved directory/file names (`node_modules`, `.git`, `.env`, `src`, `dist`) and surfaced clear validation errors for leading-hyphen project names.
- Normalized supported CLI enum flags (`--architecture`, `--language`, `--orm`, `--database`) case-insensitively before validation.

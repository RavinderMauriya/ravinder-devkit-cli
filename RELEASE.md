# Release Guide — RDK (`ravinder-devkit-cli`)

This document defines the official open-source release workflow for **RDK** (`ravinder-devkit-cli`).

> **Current Pre-Release Status:**  
> RDK is currently at **`0.1.0`** (`"private": true` in `package.json`). It is **pre-release software**: backend generation (Express 5 + Mongoose, Prisma 7, and Prisma 8 across MVC and Modular, JavaScript and TypeScript for Prisma) is implemented, while `frontend` and `fullstack` generators are not implemented yet. **Do not publish to npm while `"private": true` remains set or before all pre-release prerequisites are complete.**

---

## 1. Basic Release Flow

A release is split into three distinct phases so nothing is published prematurely:

### Phase A — Preparation (Before Tagging)

1. Confirm all planned changes for the release are merged on the release branch and the working tree is clean (`git status`).
2. Review every commit since the previous tag to determine the next Semantic Versioning bump (`0.x` rules below).
3. Verify `package.json` metadata (`name`, `version`, `description`, `bin`, `files`, `engines`, `license`, `author`, `repository`, and removal of `"private": true` when ready for public npm release).
4. Update `CHANGELOG.md` (move entries from `[Unreleased]` into the new version heading) and verify `README.md`, `LICENSE`, and `NOTICE` match the release.

### Phase B — Verification (Local & Tarball Gate)

1. Run the full test suite (`Node.js >=20.0.0`, with Mongoose/Prisma requirements noted in Section 10):
   ```bash
   npm test
   ```
   *(RDK currently defines `"test": "node --test tests"` in `package.json`. Do not assume extra scripts like `lint` or `build` exist unless added later.)*
2. Inspect the exact package tarball contents without publishing:
   ```bash
   npm pack --dry-run
   ```
3. Verify the packed archive contains only intended files (`bin/rdk.js`, `src/`, `README.md`, `package.json`, `LICENSE`, and `NOTICE`) and contains **zero** `.env` files, `tests/`, `node_modules/`, or secrets.
4. Test the packed tarball locally in a clean directory (e.g., installing the `.tgz` from `npm pack` or verifying `npx --no-install rdk --help` / `rdk create backend ...`) before any public publish.

### Phase C — Tagging, Publishing, and GitHub Release (Actual Release)

1. Bump the package version and create an annotated Git tag (or let `npm version` create the commit and `vX.Y.Z` tag):
   ```bash
   npm version 0.2.0 -m "chore(release): v%s"
   git push origin main --follow-tags
   ```
2. Publish to npm only after Phase A and Phase B pass and npm authentication / 2FA is ready:
   ```bash
   npm publish --access public
   ```
   *(When publishing from GitHub Actions with OIDC/trusted publishing or `id-token: write`, pass `--provenance`: `npm publish --provenance --access public`.)*
3. Create the matching GitHub Release for tag `v0.2.0` with the release notes copied from `CHANGELOG.md`.

---

## 2. Semantic Versioning and 0.x Version Rules

RDK follows **Semantic Versioning 2.0.0** (`MAJOR.MINOR.PATCH`):

- **Current stage (`0.y.z` — Initial Development / Pre-Release):**
  - `0.1.0` → current baseline version in `package.json`.
  - Under SemVer `0.x`, the public API, CLI flags, and generated template contracts are **not yet stable (`1.0.0`)**.
  - **PATCH (`0.1.x`, e.g. `0.1.0` → `0.1.1`):** Bug fixes in CLI parsing, template fixes, documentation accuracy, or non-breaking generated-code fixes.
  - **MINOR (`0.x.0`, e.g. `0.1.0` → `0.2.0`):** New features or intentional breaking changes during pre-release (for example, completing Mongoose full CRUD, unifying the API response contract, or adding `rdk create frontend`).
  - **Pre-release tags (optional before wide release):** `0.2.0-alpha.1`, `0.2.0-beta.1`, `0.2.0-rc.1` published under a dist-tag such as `--tag next` (`npm publish --tag next`) so `latest` is not overwritten unintentionally.
- **Stable (`>=1.0.0`) rules (once RDK reaches 1.0.0):**
  - `PATCH` (`1.0.1`): Backward-compatible bug fixes.
  - `MINOR` (`1.1.0`): Backward-compatible new features (new flags, new optional stacks).
  - `MAJOR` (`2.0.0`): Breaking changes to CLI flags, exit codes, Node.js engine minimums, or generated project contracts.

---

## 3. Conventional Commits

Use Conventional Commits so release scope and changelog entries can be derived reliably:

```text
<type>[optional scope]: <description>
```

Common types for RDK:

- `feat`: New user-facing capability (e.g., `feat(backend): add full CRUD to Mongoose templates`)
- `fix`: Bug fix (e.g., `fix(cli): infer prisma orm from --database postgresql`)
- `docs`: Documentation only (e.g., `docs: update README.md and add RELEASE.md`)
- `test`: Test additions or fixes (e.g., `test(cli): cover reserved project names`)
- `chore`: Maintenance/release tasks (e.g., `chore(release): v0.2.0`)
- `refactor`: Internal restructuring without behavior change

For breaking changes (especially post-`1.0.0` or notable `0.x` contract changes), append `!` after the type/scope (e.g., `feat(api)!: standardize DELETE response to { id, deleted: true }`) and include a `BREAKING CHANGE:` footer explaining migration steps.

---

## 4. README Requirements

Before every release, verify `README.md` accurately reflects the released tarball:

- Matches the exact commands, flags, defaults, and exit codes in `bin/rdk.js` and `src/`.
- States accurate Node.js engine requirements for both the CLI (`>=20.0.0`) and each generated stack (Mongoose `>=20.19.0`, Prisma 7 `^20.19.0 || ^22.12.0 || >=24.0.0`, Prisma 8 `^22.18.0 || ^24.11.0 || >=26.0.0` + PostgreSQL 15+).
- Documents only implemented generators (`backend`), honestly marks unimplemented generators (`frontend`, `fullstack`), and avoids suggesting unsupported combinations (such as TypeScript + Mongoose).
- Lists verified npm scripts for generated projects (`dev`, `start`, `build` for TypeScript, `db:migrate` / `db:generate` / `db:deploy` for Prisma 7, `db:init` / `db:emit` / `db:plan` / `db:migrate` / `db:verify` for Prisma 8).
- Reflects the current installation/publishing state (no broken `npx ravinder-devkit-cli` claims while `"private": true` is set).

---

## 5. Mandatory Open-Source Files

A public open-source npm release requires these root-level community and legal files:

| File | Purpose | Current Status in Repo |
|---|---|---|
| `LICENSE` | Apache License 2.0 terms matching `"license": "Apache-2.0"` in `package.json` | **Created** (Copyright 2026 Ravinder Mauriya) |
| `NOTICE` | Apache 2.0 attribution notice and generated-project independence note | **Created** (included in `package.json` `"files"`) |
| `CHANGELOG.md` | Human-readable history of changes per version (`Keep a Changelog` format) | **Created** (`[Unreleased]` section) |
| `CONTRIBUTING.md` | How to set up locally, run `npm test`, follow RDK simplicity rules, and submit PRs | **Created** |
| `SECURITY.md` | Private vulnerability reporting process and supported versions | **Created** (pre-publication notice until GitHub upload) |
| `CODE_OF_CONDUCT.md` | Community behavior standards for issues and PRs (Contributor Covenant v2.1) | **Created** (pre-publication notice until GitHub upload) |

> **Pre-publication reminder:** Update `SECURITY.md` and `CODE_OF_CONDUCT.md` with live GitHub / maintainer contact details and set `"repository"`, `"homepage"`, and `"bugs"` in `package.json` before removing `"private": true`.

---

## 6. Keep a Changelog Format

`CHANGELOG.md` should follow [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) with ISO dates (`YYYY-MM-DD`) and standard sections (`Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`).

RDK-specific example:

```markdown
# Changelog

All notable changes to `ravinder-devkit-cli` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Express 5 backend scaffolding for MVC and Modular architectures.
- Mongoose (JavaScript) full CRUD and Prisma 7 / Prisma 8 (JavaScript and TypeScript) templates.

### Changed
- Standardized JSON success (`{ status: "ok", data }`) and error (`{ status: "error", message }`) contracts across all 10 backend templates.

### Fixed
- Inferred `--orm prisma` when `--database postgresql` is passed, rejected reserved names (`node_modules`, `.git`, `.env`, `src`, `dist`), and reported leading-hyphen project names clearly.
```

*(Move `[Unreleased]` items into a dated `## [X.Y.Z] - YYYY-MM-DD` heading only when actually tagging and cutting a release.)*

---

## 7. Common Release Mistakes

Avoid these pitfalls before tagging or running `npm publish`:

1. **Publishing with `"private": true` still set** — `npm publish` will fail until `"private": true` is intentionally removed for the public release.
2. **Leaving `files` incomplete or packaging generated/test artifacts** — `package.json` uses `"files": ["bin/", "src/", "README.md", "LICENSE", "NOTICE"]`. If a new top-level runtime directory is added later without updating `files`, the published CLI breaks (`MODULE_NOT_FOUND`). Conversely, never allow `tests/`, `tests/mybed/`, `.env`, or local logs into the tarball.
3. **Shipping real `.env` files inside `src/templates/`** — Templates must only contain `env.tmpl` and `.env.example` (never a real `.env` with local credentials).
4. **Missing/non-executable `bin/rdk.js` shebang or wrong `"bin"` path** — `bin/rdk.js` must keep `#!/usr/bin/env node` with LF line endings (configured in `.gitattributes`? Verify!) and match `"bin": { "rdk": "./bin/rdk.js" }`.
5. **Publishing broken dependencies or unverified `README.md` examples** — Every documented flag and generated `npm run ...` script must match `src/core/parse-args.js`, `src/core/validate-options.js`, and `src/config/package-options.js`.
6. **Forgetting `0.x` vs `1.0.0` expectations** — Do not label pre-release software as stable `1.0.0` before live database verification (including PostgreSQL 15+ for Prisma 7/8) and all planned checks pass.
7. **Publishing with uncommitted changes or without checking `npm whoami` / package name availability** — Verify `"ravinder-devkit-cli"` (or chosen npm package name) is available/owned by you before publishing.

---

## 8. Open-Source Release Requirements

Before executing `npm publish` for a public open-source release:

1. **npm Authentication & Two-Factor Authentication (2FA):**
   - Enable **2FA (`auth-and-writes`)** on the publishing npm account.
   - For local interactive publishing, authenticate via `npm login` and complete the OTP prompt on `npm publish`.
   - For CI publishing, use **npm Trusted Publishing (OIDC)** or a scoped granular access token with 2FA enforcement; never commit tokens to the repository.
2. **npm Provenance (`--provenance`):**
   - Generating supply-chain provenance requires a supported CI environment (such as GitHub Actions with `permissions: id-token: write` and a public repository + `"repository"` field in `package.json`).
   - Run `npm publish --provenance --access public` from CI so users can cryptographically verify that the npm package was built from the tagged GitHub commit. *(Note: `--provenance` cannot be generated from a local developer laptop.)*
3. **Package Metadata Completeness:**
   - Ensure `package.json` includes accurate `"license"`, `"repository"`, `"homepage"`, `"bugs"`, and `"engines": { "node": ">=20.0.0" }`, and confirm `"private": true` is removed only when ready to go public.
4. **Secret & Cleanliness Audit:**
   - Confirm no `.env` files, database URIs with credentials, API keys, or personal paths exist in tracked files or the packed tarball.

---

## 9. Automation Tools

RDK currently keeps **zero external dependencies** and has no release automation scripts configured yet. Once the project is ready for automated releases, consider:

- **GitHub Actions CI:** Run `npm test` across supported Node.js versions (e.g., `20.x`, `22.x`, `24.x`, `26.x`) on every PR and tag, and verify `npm pack --dry-run`.
- **GitHub Actions Publish Workflow (with OIDC Provenance):** Trigger on `v*.*.*` tags to run tests and publish via `npm publish --provenance --access public`.
- **Versioning & Changelog Automation (optional later):** Tools like `release-please` or `changesets` can automate `CHANGELOG.md` updates, version bump PRs, and GitHub Releases from Conventional Commits.

*(Do not add CI or release automation tooling until explicitly planned and verified.)*

---

## 10. RDK-Specific Release Checklist

Complete every item in order before any public release of `ravinder-devkit-cli`:

### Pre-Release & Repository Prerequisites
- [ ] Decide final public npm package name (`ravinder-devkit-cli` or alternative) and verify availability/ownership on npm.
- [ ] Verify root open-source files (`LICENSE`, `NOTICE`, `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`) are finalized with live GitHub / maintainer contact details.
- [ ] Update `package.json` with `"repository"`, `"homepage"`, `"bugs"`, and remove `"private": true` only when ready to publish (`"license": "Apache-2.0"` and `"author": "Ravinder Mauriya"` are already set).
- [ ] Verify `CHANGELOG.md` documents all changes under the target `0.x` version and `README.md` matches current CLI behavior.

### Package Contents, `bin`, and Template Hygiene
- [ ] Verify `"bin": { "rdk": "./bin/rdk.js" }` points to `bin/rdk.js` with `#!/usr/bin/env node` on line 1.
- [ ] Verify `"files": ["bin/", "src/", "README.md", "LICENSE", "NOTICE"]` covers all runtime modules, all 10 backend templates under `src/templates/backend/`, and Apache 2.0 `LICENSE` + `NOTICE`.
- [ ] Confirm **no `.env` files** exist anywhere inside `src/templates/` (only `env.tmpl` and `.env.example` should be present).
- [ ] Confirm **no test artifacts** (`tests/mybed/`), `node_modules/`, or local debug logs are included in the tarball.
- [ ] Run `npm pack --dry-run` and inspect every listed file path.

### Verification & Smoke Checks
- [ ] Run `npm test` on a clean working tree and confirm all tests pass (`0` failures, `0` skipped).
- [ ] Pack a local tarball (`npm pack`), install it globally or in an isolated test directory (`tests/mybed/`), and verify `rdk --version`, `rdk --help`, and `rdk create backend ...` work from the packed `bin` entry.
- [ ] Verify generated projects (Mongoose MVC/Modular and Prisma 7/8 MVC/Modular JS & TS) contain `.env`, `.env.example`, `.gitignore` (with `.env` ignored and `!.env.example` preserved), valid `package.json` scripts, and no RDK dependency.
- [ ] Before calling a release **`1.0.0` stable**, verify live PostgreSQL 15+ migrations and HTTP CRUD for all 8 Prisma 7/8 combinations alongside live MongoDB CRUD for Mongoose MVC/Modular.

### Publish & Post-Release
- [ ] Confirm npm 2FA is enabled and CI provenance (`--provenance`, `id-token: write`) is configured if publishing from GitHub Actions.
- [ ] Create annotated Git tag `vX.Y.Z` matching `package.json` `"version"` and push branch + tag.
- [ ] Publish (`npm publish --provenance --access public` in CI, or `npm publish --access public` locally if CI provenance is not yet configured).
- [ ] Create the GitHub Release for `vX.Y.Z` using the matching `CHANGELOG.md` notes and verify `npx ravinder-devkit-cli --version` (or linked binary) resolves cleanly.

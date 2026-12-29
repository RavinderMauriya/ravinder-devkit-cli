# Release Guide — RDK (`ravinder-devkit-cli`)

This document defines the official open-source release workflow for **RDK** (`ravinder-devkit-cli`).

> **Current Pre-1.0.0 Status:**
>
> RDK is currently prepared at **`0.2.0`** in `package.json` (`"private"` is removed, and canonical npm publishing metadata is configured). It remains **pre-`1.0.0` (`0.x`) development software**: backend generation (Express 5 + Mongoose, Prisma 7, and Prisma 8 across MVC and Modular, JavaScript and TypeScript for Prisma), frontend generation (React 19 + Vite 8 across MVC and Modular, JavaScript and TypeScript, with optional React Router, Axios, Tailwind CSS v4, and Redux Toolkit), and full-stack generation (`rdk create fullstack`, separate `client/` and `server/` packages with preconfigured CORS and optional Axios) are implemented. **Planned dual-registry automation (GitHub Packages publishing, isolated staging helper, GitHub Actions workflows, and npm Trusted Publishing) is not implemented or verified yet.**

---

## 1. Basic Release Flow

A release is split into three distinct phases so nothing is published prematurely:

### Phase A — Preparation (Before Tagging)

1. Confirm all planned changes for the release are merged on the release branch and the working tree is clean (`git status`).
2. Review every commit since the previous tag to determine the next Semantic Versioning bump (`0.x` rules below).
3. Verify canonical `package.json` metadata:
   - `name`: `"ravinder-devkit-cli"` (unscoped primary package on npm)
   - `version`: incremented past any already-published version (`0.1.0` is immutable once published)
   - `repository`, `homepage`, `bugs`, `bin` (`{ "rdk": "./bin/rdk.js" }`), `files`, `engines`, `license`, `author`
   - `publishConfig`: `{ "registry": "https://registry.npmjs.org", "access": "public" }` (keeps committed `package.json` pinned to npm and prevents accidental publishes to an arbitrary `.npmrc` registry)
   - Confirm `"private": true` is not set and no scoped `@ravindermauriya/...` package name is added to committed `package.json`.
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
4. Test the packed tarball locally in a clean directory (e.g., installing the `.tgz` from `npm pack` or verifying `npx --no-install rdk --help`, `rdk create backend ...`, `rdk create frontend ...`, and `rdk create fullstack ...`) before any public publish.

### Phase C — Tagging, Publishing, and GitHub Release (Actual Release)

1. Bump the package version cleanly before tagging (e.g., `0.1.1-beta.1` or `0.2.0`) and keep the exact same SemVer `version` and matching dist-tag across both registries:
   ```bash
   npm version 0.2.0 -m "chore(release): v%s"
   git push origin main --follow-tags
   ```
2. Publish the canonical package (`ravinder-devkit-cli`) to npm (`https://registry.npmjs.org`) only after Phase A and Phase B pass and npm authentication / 2FA is ready:
   ```bash
   # Pre-release dist-tag:
   npm publish --access public --tag beta

   # Or standard latest release:
   npm publish --access public
   ```
   *(Automated `--provenance` publishing via GitHub Actions OIDC is **planned, not yet configured**; only pass `--provenance` once a verified CI workflow with `id-token: write` and npm Trusted Publishing is active.)*
3. **Planned (Not Yet Implemented) — Publish `@ravindermauriya/ravinder-devkit-cli` to GitHub Packages (`https://npm.pkg.github.com`) via an isolated staging copy:**
   - Because GitHub Packages strictly requires scoped names (`@ravindermauriya/ravinder-devkit-cli`) while npm keeps `ravinder-devkit-cli` unscoped, and because `publishConfig.registry` in committed `package.json` targets `https://registry.npmjs.org`, **never modify committed `package.json` in place** to publish to GitHub Packages.
   - Instead, once the staging helper/workflow is implemented, copy only the distributable package files (`bin/`, `src/`, `README.md`, `LICENSE`, `NOTICE`, `package.json`) into an **isolated temporary directory** outside the tracked repository (e.g., `$RUNNER_TEMP`).
   - Modify `package.json` **only inside that temporary staging copy** to set:
     - `"name": "@ravindermauriya/ravinder-devkit-cli"`
     - `"publishConfig": { "registry": "https://npm.pkg.github.com" }`
   - Preserve all other canonical `package.json` metadata (`version`, `description`, `type`, `license`, `author`, `repository`, `homepage`, `bugs`, `bin`, `files`, `engines`, `scripts`, `keywords`) and all source/template files verbatim so runtime behavior is unchanged and the package links to `RavinderMauriya/ravinder-devkit-cli`.
   - Verify the staged tarball with `npm pack --dry-run`, publish with the **matching dist-tag** (`--tag beta` or default `latest`) and **without** `--provenance`, and delete the temporary staging directory afterwards.
4. Create the matching GitHub Release for tag `v0.2.0` with the release notes copied from `CHANGELOG.md`.

### Dual-Registry Synchronization & Binary Compatibility

- **Version & dist-tag parity:** Every release published to both registries must use the same SemVer `version` and the same dist-tag (`beta` vs `latest`) from the same Git tag so npm and GitHub Packages never drift out of sync.
- **`rdk` binary conflict:** Both packages install the same `rdk` CLI binary (`"bin": { "rdk": "./bin/rdk.js" }`). Remind users not to globally install both `ravinder-devkit-cli` and `@ravindermauriya/ravinder-devkit-cli` on the same machine.

---

## 2. Semantic Versioning and 0.x Version Rules

RDK follows **Semantic Versioning 2.0.0** (`MAJOR.MINOR.PATCH`):

- **Current stage (`0.y.z` — Initial Development / Pre-Release):**
  - `0.2.0` → current stable pre-`1.0.0` target version in `package.json` (following `0.1.0` and `0.2.0-beta`).
  - Under SemVer `0.x`, the public API, CLI flags, and generated template contracts are **not yet stable (`1.0.0`)**.
  - **PATCH (`0.1.x`, e.g. `0.1.0` → `0.1.1`):** Bug fixes in CLI parsing, template fixes, documentation accuracy, or non-breaking generated-code fixes.
  - **MINOR (`0.x.0`, e.g. `0.1.0` → `0.2.0`):** New features or intentional breaking changes during pre-release (for example, completing Mongoose full CRUD, unifying the API response contract, or adding `rdk create frontend` with React MVC/Modular, Tailwind CSS v4, and Redux Toolkit).
  - **Pre-release tags (optional before wide release):** `0.2.0-alpha.1`, `0.2.0-beta.1`, `0.2.0-rc.1` published under `--tag beta` (`npm publish --access public --tag beta`) so `latest` is not overwritten unintentionally.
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
- States accurate Node.js engine requirements for both the CLI (`>=20.0.0`) and each generated stack (Mongoose `>=20.19.0`, Prisma 7 `^20.19.0 || ^22.12.0 || >=24.0.0`, Prisma 8 `^22.18.0 || ^24.11.0 || >=26.0.0` + PostgreSQL 15+, React frontend `^20.19.0 || >=22.12.0`).
- Documents implemented generators (`backend`, `frontend`, `fullstack`) accurately, explains defaults and precedence cleanly, and avoids suggesting unsupported combinations (such as backend TypeScript + Mongoose, fullstack-only flags on standalone commands, or backend flags with `create frontend`).
- Lists verified npm scripts for generated projects (`dev`, `start`, `build` for backend TypeScript; `db:migrate` / `db:generate` / `db:deploy` for Prisma 7; `db:init` / `db:emit` / `db:plan` / `db:migrate` / `db:verify` for Prisma 8; `dev`, `typecheck` for frontend TypeScript, `build`, `preview` for React frontend).
- Reflects the current installation/publishing state (`npx ravinder-devkit-cli` on npm as primary, any planned GitHub Packages mirror accurately described as not yet published and requiring auth, and warning against dual global `rdk` installs).

---

## 5. Mandatory Open-Source Files

A public open-source npm release requires these root-level community and legal files:

| File | Purpose | Current Status in Repo |
|---|---|---|
| `LICENSE` | Apache License 2.0 terms matching `"license": "Apache-2.0"` in `package.json` | **Created** (Copyright 2026 Ravinder Mauriya) |
| `NOTICE` | Apache 2.0 attribution notice and generated-project independence note | **Created** (included in `package.json` `"files"`) |
| `CHANGELOG.md` | Human-readable history of changes per version (`Keep a Changelog` format) | **Created** (`[Unreleased]` and dated `0.2.0` / `0.2.0-beta` sections) |
| `CONTRIBUTING.md` | How to set up locally, run `npm test`, follow RDK simplicity rules, and submit PRs | **Created** |
| `SECURITY.md` | Private vulnerability reporting process and supported versions | **Created** (points to GitHub Security Advisories at `RavinderMauriya/ravinder-devkit-cli`; enable Private Vulnerability Reporting in repo settings) |
| `CODE_OF_CONDUCT.md` | Community behavior standards for issues and PRs (Contributor Covenant v2.1) | **Created** (links to `RavinderMauriya/ravinder-devkit-cli`; add maintainer email contact if desired) |

> **Pre-publication reminder:** Canonical `"repository"`, `"homepage"`, `"bugs"`, and `"publishConfig"` metadata are configured in `package.json` (`"private"` is absent). Before tagging a release or enabling GitHub Packages distribution, confirm `SECURITY.md` and `CODE_OF_CONDUCT.md` include live maintainer/repository reporting instructions.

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

1. **Mutating committed `package.json` for GitHub Packages or mismatching `publishConfig`** — never overwrite committed `name` or `publishConfig.registry` in the tracked workspace to publish `@ravindermauriya/ravinder-devkit-cli`; always mutate only an isolated temporary staging copy so `ravinder-devkit-cli` remains canonical for npm.
2. **Leaving `files` incomplete or packaging generated/test artifacts** — `package.json` uses `"files": ["bin/", "src/", "README.md", "LICENSE", "NOTICE"]`. If a new top-level runtime directory is added later without updating `files`, the published CLI breaks (`MODULE_NOT_FOUND`). Conversely, never allow `tests/`, `tests/mybed/`, `.env`, or local logs into the tarball.
3. **Shipping real `.env` files inside `src/templates/`** — Templates must only contain `env.tmpl` and `.env.example` (never a real `.env` with local credentials).
4. **Missing/non-executable `bin/rdk.js` shebang or wrong `"bin"` path** — `bin/rdk.js` must keep `#!/usr/bin/env node` with LF line endings (configured via `bin/*.js text eol=lf` in `.gitattributes`) and match `"bin": { "rdk": "./bin/rdk.js" }`.
5. **Publishing broken dependencies or unverified `README.md` examples** — Every documented flag and generated `npm run ...` script must match `src/core/parse-args.js`, `src/core/validate-options.js`, and `src/config/package-options.js`.
6. **Forgetting `0.x` vs `1.0.0` expectations** — Do not label pre-release software as stable `1.0.0` before live database verification (including PostgreSQL 15+ for Prisma 7/8) and all planned checks pass.
7. **Publishing with uncommitted changes or without checking `npm whoami` / package name availability** — Verify `"ravinder-devkit-cli"` (or chosen npm package name) is available/owned by you before publishing.

---

## 8. Open-Source & Dual-Registry Requirements

Before executing any publish (`npm` now, or the planned GitHub Packages mirror once implemented):

1. **npm Authentication (`https://registry.npmjs.org`):**
   - Enable **2FA (`auth-and-writes`)** on the publishing npm account.
   - For local interactive publishing, authenticate via `npm login` and complete the OTP prompt on `npm publish`.
   - For automated CI publishing (**planned, not yet configured**), use **npm Trusted Publishing (OIDC)** or a scoped automation / granular access token with **2FA bypass enabled for publishing** where required (non-interactive CI jobs cannot complete interactive OTP prompts); never commit tokens to the repository.
2. **GitHub Packages Authentication (`https://npm.pkg.github.com` — Planned):**
   - For automated CI publishing (**planned, not yet configured**), use `${{ secrets.GITHUB_TOKEN }}` with workflow/job `permissions: packages: write` and `contents: read`.
   - For local manual publishing, use a Classic GitHub Personal Access Token (PAT) with `write:packages` and `read:packages` (`repo` if private) injected via `~/.npmrc` environment substitution (`//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}`), never committed inside the repo.
   - Remember that **consumer installs from GitHub Packages require authentication (`read:packages` + `.npmrc`) even when the package is public**, so npm must stay the primary zero-auth channel.
3. **npm Provenance (`--provenance` — Planned):**
   - Supply-chain provenance applies to **`registry.npmjs.org` only** (do not pass `--provenance` when publishing to `npm.pkg.github.com`).
   - Requires a supported CI environment (such as GitHub Actions with `permissions: id-token: write`), a public repository, and matching `"repository"` metadata in `package.json`. **Neither GitHub Actions CI nor npm Trusted Publishing is currently configured or verified in this repo.**
4. **Package Metadata Completeness:**
   - Canonical `package.json` already configures `"license"`, `"author"`, `"repository"`, `"homepage"`, `"bugs"`, `"publishConfig"`, and `"engines": { "node": ">=20.0.0" }` (with `"private"` absent).
5. **Secret & Cleanliness Audit:**
   - Confirm no `.env` files, database URIs with credentials, API keys, `.npmrc` tokens, or personal paths exist in tracked files or the packed tarball.

---

## 9. Automation Tools (Planned — Not Yet Implemented)

RDK currently keeps **zero external dependencies** and has **no `.github/workflows/` CI pipelines, staging publish scripts, or npm Trusted Publishing configured yet**. Once explicitly approved and implemented, dual-registry automation will cover:

- **GitHub Actions CI:** Run `npm test` across supported Node.js versions (e.g., `20.x`, `22.x`, `24.x`, `26.x`) on every PR and tag, and verify `npm pack --dry-run`.
- **GitHub Actions Dual-Registry Release Workflow (Planned):** Trigger on `v*.*.*` tags with two isolated publish jobs after tests pass:
  - **npm job (`id-token: write`, `contents: read`):** publishes canonical `ravinder-devkit-cli` to `https://registry.npmjs.org` with `--provenance --access public` (and `--tag beta` if pre-release).
  - **GitHub Packages job (`packages: write`, `contents: read`):** stages packable files into `$RUNNER_TEMP`, rewrites `"name"` → `"@ravindermauriya/ravinder-devkit-cli"` and `"publishConfig"` → `{ "registry": "https://npm.pkg.github.com" }` in the staging copy only, and publishes without `--provenance`.
- **Versioning & Changelog Automation (optional later):** Tools like `release-please` or `changesets` can automate `CHANGELOG.md` updates, version bump PRs, and GitHub Releases from Conventional Commits.

*(Do not add CI workflows, `.npmrc` files, or release automation scripts until explicitly planned, implemented, and verified.)*

---

## 10. RDK-Specific Release Checklist

Complete every applicable item in order before any release of `ravinder-devkit-cli` (and complete the GitHub Packages steps once the dual-registry workflow is implemented):

### Pre-Release & Repository Prerequisites
- [ ] Verify canonical `package.json` metadata (`name: "ravinder-devkit-cli"`, `"repository"`, `"homepage"`, `"bugs"`, `"publishConfig"` pointing to `https://registry.npmjs.org` / `"access": "public"`, `"license": "Apache-2.0"`, `"author": "Ravinder Mauriya"`, and `"private"` absent).
- [ ] Verify root open-source files (`LICENSE`, `NOTICE`, `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`) reflect live GitHub / maintainer details.
- [ ] Verify `CHANGELOG.md` documents all changes under the target `0.x` version and `README.md` matches current CLI behavior (including npm primary install and GitHub Packages warnings).

### Package Contents, `bin`, and Template Hygiene
- [ ] Verify `"bin": { "rdk": "./bin/rdk.js" }` points to `bin/rdk.js` with `#!/usr/bin/env node` on line 1.
- [ ] Verify `"files": ["bin/", "src/", "README.md", "LICENSE", "NOTICE"]` covers all runtime modules, all 10 backend templates under `src/templates/backend/`, all frontend templates (MVC and Modular base templates plus Router, Axios, Tailwind, and Redux overlays) under `src/templates/frontend/`, fullstack root templates under `src/templates/fullstack/`, and Apache 2.0 `LICENSE` + `NOTICE`.
- [ ] Confirm **all 15 `.gitignore` templates** (10 backend + 4 frontend + 1 fullstack) are stored as `gitignore.tmpl` and mapped cleanly to `.gitignore` during generation.
- [ ] Confirm **no `.env` files or `.npmrc` auth tokens** exist anywhere inside `src/templates/` or tracked root files (only `env.tmpl` and `.env.example` should be in templates).
- [ ] Confirm **no test artifacts** (`tests/mybed/`), accidental root lockfiles, `node_modules/`, or local debug logs are included in the tarball.
- [ ] Run `npm pack --dry-run` and inspect every listed file path.

### Verification & Smoke Checks
- [ ] Run `npm test` on a clean working tree and confirm all tests pass (`0` failures, `0` skipped).
- [ ] Pack a local tarball (`npm pack`), install/extract it in an isolated test directory (`tests/mybed/`), and verify `rdk --version`, `rdk --help`, `rdk create backend ...`, `rdk create frontend ...`, and `rdk create fullstack ...` work from the packed `bin` entry and generate `.gitignore` files cleanly.
- [ ] Verify generated backend projects (Mongoose MVC/Modular and Prisma 7/8 MVC/Modular JS & TS) contain `.env`, `.env.example`, `.gitignore` (with `.env` ignored and `!.env.example` preserved), valid `package.json` scripts, and no RDK dependency.
- [ ] Verify generated frontend projects (MVC/Modular JS & TS with Plain/Tailwind CSS and optional `--router`, `--axios`, `--state redux`) include valid `package.json` scripts (`typecheck` on TS), pass `npm run build`, generate `.env` / `.env.example` only when `--axios` is selected, and include no RDK dependency.
- [ ] Verify generated full-stack projects (`client/` + `server/`) use `<name>-client` / `<name>-server` package names, preconfigure `CORS_ORIGIN=http://localhost:5173` on `server/` and `VITE_API_BASE_URL=http://localhost:5000/api` on `client/` (omitted with `--no-axios`), expose `npm --prefix` root scripts cleanly without workspaces/`concurrently`, install `server/` then `client/` sequentially, pass TS/Vite builds, and include `.gitignore` in root, `client/`, and `server/`.
- [ ] Before calling a release **`1.0.0` stable**, verify live PostgreSQL 15+ migrations and HTTP CRUD for all 8 Prisma 7/8 combinations alongside live MongoDB CRUD for Mongoose MVC/Modular.

### Publish & Post-Release
- [ ] Confirm npm 2FA is enabled for local publishes (or configure & verify CI OIDC Trusted Publishing before passing `--provenance`).
- [ ] Increment `version` past any already-published version (`0.1.0`, `0.2.0-beta`), create annotated Git tag `vX.Y.Z`, and push branch + tag.
- [ ] Publish canonical `ravinder-devkit-cli` to `https://registry.npmjs.org` (`npm publish --access public`, adding `--tag beta` for pre-releases or `--provenance` only from verified CI).
- [ ] *(Planned — not yet implemented)* Once the isolated staging workflow/script is added, stage a temporary copy with `"name": "@ravindermauriya/ravinder-devkit-cli"` and `"publishConfig": { "registry": "https://npm.pkg.github.com" }`, verify `npm pack --dry-run`, and publish the matching version and dist-tag to GitHub Packages without `--provenance`.
- [ ] Confirm committed root `package.json` remains unchanged for npm (`ravinder-devkit-cli`), create the GitHub Release for `vX.Y.Z`, inspect `npm view ravinder-devkit-cli dist-tags`, and verify the published tag resolves cleanly (e.g., `npx ravinder-devkit-cli@beta --version` for `--tag beta` or `npx ravinder-devkit-cli --version` if published as `latest`).

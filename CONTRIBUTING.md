# Contributing to Ravinder DevKit (RDK)

Thank you for your interest in contributing to **Ravinder DevKit (RDK)** (`ravinder-devkit-cli`).

RDK is currently a `0.x` (`0.2.0`) CLI project focused on generating clean, readable Express 5 backend, React + Vite frontend, and full-stack (`client/` + `server/`) boilerplates.

## Guiding Principles

Generated code should feel lightweight and easy to understand:
- Keep generated projects readable, minimal, and free of unnecessary abstractions.
- Avoid introducing runtime dependencies into the RDK CLI (`package.json` currently has zero external dependencies).
- Keep generated projects completely independent of RDK at runtime.
- Preserve existing MVC and Modular template conventions unless a change is specifically intended and tested across affected templates.

## Prerequisites

- **Node.js `>=20.0.0`** (for running the RDK CLI and `npm test`)
- **Generated runtime requirements (when manually testing generated projects):**
  - **Mongoose backend templates:** Node.js `>=20.19.0` and a local MongoDB instance
  - **Prisma 7 backend templates:** Node.js `^20.19.0 || ^22.12.0 || >=24.0.0` and PostgreSQL
  - **Prisma 8 backend templates:** Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` and PostgreSQL 15+
  - **React frontend templates:** Node.js `^20.19.0 || >=22.12.0`
  - **Full-stack projects:** Combined frontend + backend requirements above

## Local Setup

1. Clone or open the repository locally (`ravinder-devkit-cli`).
2. Run the CLI directly with Node.js (no install step is needed for the root CLI):
   ```bash
   node bin/rdk.js --help
   ```
3. Optionally link the CLI locally for testing:
   ```bash
   npm link
   npx --no-install rdk --help
   ```

## Running Tests

Run the automated test suite from the repository root:

```bash
npm test
```

> **Windows note:** Destination safety tests create temporary directory junctions (`fs.symlink(..., "junction")`) inside `tests/mybed/` and require a normal shell environment where junction creation is permitted. Keep any manual test projects under `tests/mybed/` (ignored by `.gitignore`), and never generate test artifacts into the repository root or commit `.env` files.

## Project Structure

```text
ravinder-devkit-cli/
├── bin/
│   └── rdk.js                  # CLI executable entry point
├── src/
│   ├── commands/               # CLI commands and help/onboarding output
│   ├── config/                 # Compatibility matrix and template package configs
│   ├── core/                   # Argument parsing, validation, template rendering, safe atomic staging
│   ├── generators/             # Backend, frontend, and fullstack project generators
│   ├── prompts/                # Interactive terminal prompts (backend, frontend, fullstack)
│   ├── templates/
│   │   ├── backend/            # MVC & Modular templates (Mongoose, Prisma 7, Prisma 8)
│   │   ├── frontend/           # React + Vite MVC & Modular base templates and optional overlays
│   │   └── fullstack/          # Root fullstack package.json, gitignore.tmpl, and README templates
│   └── utils/                  # Errors, file-system safety, logger, naming checks
└── tests/                      # Automated unit, CLI, and generator tests
```

## Contribution Workflow & Pull Request Expectations

1. **Inspect before editing:** Review [RDK_PROJECT_BLUEPRINT.md](RDK_PROJECT_BLUEPRINT.md), [AI_AGENT_GUARDRAILS.md](AI_AGENT_GUARDRAILS.md), and existing code in the area you want to change.
2. **Keep changes focused:** Submit small, single-purpose pull requests rather than broad refactors.
3. **Update tests and docs:**
   - Add or update targeted tests in `tests/` for every behavioral fix or template change.
   - Ensure `npm test` passes completely with zero skipped tests.
   - Update `README.md`, generated template `README.md` files, and `CHANGELOG.md` (`[Unreleased]`) when user-facing behavior changes.
4. **Be honest about verification:** Clearly state what was tested directly (and note if live database checks such as PostgreSQL were not executed).
5. **Licensing:** By submitting a contribution, you agree that your contribution will be licensed under the **Apache License 2.0** (see [LICENSE](LICENSE), Section 5).

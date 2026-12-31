# Security Policy

## Supported Versions

Ravinder DevKit (RDK) (`ravinder-devkit-cli`) is currently maintained at stable `1.0.0` (`1.0.x`).

| Version | Supported |
|---|---|
| `1.0.x` | Supported (active fixes) |
| `< 1.0.0` (`0.1.x`, `0.2.x`) | Upgrade to `1.0.x` |

## Reporting a Vulnerability

> **Repository:** `https://github.com/RavinderMauriya/ravinder-devkit-cli`
>
> Please check whether **GitHub Private Vulnerability Reporting** is enabled under **Security → Advisories → Report a vulnerability** at `https://github.com/RavinderMauriya/ravinder-devkit-cli/security` before reporting. Do not invent or use unverified contact addresses.

Please **do not** disclose security vulnerabilities in public issues, discussions, or pull requests. Submit reports privately through GitHub's **Security → Advisories → Report a vulnerability** workflow on the repository.

## What to Include in a Report

To help diagnose and fix the issue quickly, please include:
- A clear description of the vulnerability and its potential impact.
- Which component is affected (for example, CLI argument/path handling vs. a specific generated backend, frontend, or fullstack template).
- Step-by-step reproduction instructions, affected RDK version, Node.js version, and OS.
- Any relevant proof-of-concept input or patch suggestions (without including real credentials or sensitive data).

## Expected Response Process

1. Maintainers will acknowledge receipt of the private report via GitHub Security Advisories and begin triage.
2. Affected CLI code or generated templates will be reproduced and evaluated privately.
3. A fix and release notes/advisory will be prepared before public disclosure whenever practical.

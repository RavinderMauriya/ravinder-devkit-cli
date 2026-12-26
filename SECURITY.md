# Security Policy

## Supported Versions

Ravinder DevKit (RDK) (`ravinder-devkit-cli`) is currently in **pre-release (`0.1.0`)**.

| Version | Supported |
|---|---|
| `0.1.x` (pre-release) | Active development fixes |

## Reporting a Vulnerability

> **Current Pre-Publication Limitation:**  
> This repository is currently local-only and has not yet been uploaded to GitHub.
> **GitHub Private Vulnerability Reporting** will be enabled once the repository is published on GitHub. Until the repository is publicly hosted, no public issue tracker or remote reporting endpoint is active.

Please **do not** disclose security vulnerabilities in public issues, discussions, or pull requests once the repository is published. Instead, submit reports privately through GitHub's **Security → Advisories → Report a vulnerability** workflow once enabled.

## What to Include in a Report

To help diagnose and fix the issue quickly, please include:
- A clear description of the vulnerability and its potential impact.
- Which component is affected (for example, CLI argument/path handling vs. a specific generated backend template).
- Step-by-step reproduction instructions, affected RDK version, Node.js version, and OS.
- Any relevant proof-of-concept input or patch suggestions (without including real credentials or sensitive data).

## Expected Response Process

Once private vulnerability reporting is active on the published repository:
1. Maintainers will acknowledge receipt of the report and begin triage.
2. Affected CLI code or generated templates will be reproduced and evaluated privately.
3. A fix and release notes/advisory will be prepared before public disclosure whenever practical.

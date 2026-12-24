---
type: Decision
title: Pinned runtimes and verification route
description: Project suites run through ci/verify inside docker.io/library/node pinned to the linux/amd64 platform manifest sha256:12f54caf…; gnostoa checks run in its digest-pinned OCI image; GitHub Actions is the authoritative gate.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T22:00:00Z"
x-project-knowledge:
  id: lng.decision.0005-runtimes-and-verification
  owners:
    - human:ktogias
  relations:
    - kind: governs
      target: /systems/game-app.md
---

# Pinned runtimes and verification route

## Context

Gnostoa requires project and CI execution in OCI images pinned by digest,
centralised CI as the authority, and advisory local hooks using the same
commands.

## Decision

- [ci/verify](../../ci/verify) is the single entry point for the declared Gnostoa OCI suites. `fast` runs
  `tests/unit`, `regression` runs unit and regression tests. Other suites are
  declared absent and report `SKIP`.
- `ci/verify` enters the same project image locally and in GitHub Actions.
  The container has no network and the workspace mount is read-only. The
  central policy job also isolates the Gnostoa tool container. It checks both
  repository image variables against their declarations.
- The declared image is the platform manifest
  `docker.io/library/node@sha256:12f54cafa58d0e96554ae05871e29663ff7241836377dc9a7916449b8adb062c`
  (Node.js 22 Alpine, linux/amd64), because gnostoa compares the observed
  platform manifest with the declaration.
- For `adoption-check`, the host adapter uses Docker Buildx and Python 3 to
  check the raw registry manifest digest and its binding to the entered
  container configuration. The invocation-bound observation is published
  atomically alongside the suite evidence.
- Capabilities `integration`, `smoke`, `extended` and `deployable_artifact`
  are false for this OCI adapter. As a separate mandatory provider regression
  step, run [ci/browser-smoke](../../ci/browser-smoke) on the hosted Linux
  runner with Chrome for Testing 159.0.8154.112 (archive SHA-256
  `6b10f4a9d82f26bff4c2ad4884f3ff955245de7cd8c9ec0745eee485fdd2f4eb`) and
  Node 22.23.4. The OS is provider-managed, not an OCI-pinned runtime. The
  browser probe starts a fresh profile and disables page networking; it
  exercises persistence, timers, audio activation, error handling and layout
  through the real offline entry point. No production build or browser package
  is required to play.

## Consequences

- Local OCI suite runs require Docker. `LNG_VERIFY_IN_RUNTIME=1` is available
  for quick feedback from host Node.js. The optional Git hooks have a
  30-second budget and use only a cached image. Pre-commit verifies an
  archive of the staged tree; pre-push verifies each outgoing commit snapshot
  (deletions have no snapshot). Neither uses unstaged files as evidence.
  Run `bash tests/hook-snapshots.sh` on a Git host to verify these boundaries;
  centralized candidate checks remain authoritative. Hooks require GNU timeout
  (or gtimeout), Git, Docker and a cached runtime; once enabled they block on
  test failure, timeout or missing tooling. Multiple refs at the same commit
  are checked once; tags not pointing to commits are explicitly skipped.
  This is an archive of the project tree, not submodule contents, and the
  candidate-owned verifier runs on the trusted developer host. Do not execute
  hooks for untrusted candidate scripts. Abrupt SIGKILL cannot guarantee cleanup.
- Updating Node.js means a reviewed change to the manifest and the GitHub
  variable `PROJECT_VERIFICATION_IMAGE` together.

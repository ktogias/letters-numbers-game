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

- [ci/verify](../../ci/verify) is the single entry point. `fast` runs
  `tests/unit`, `regression` runs unit and regression tests. Other suites are
  declared absent and report `SKIP`.
- On a workstation `ci/verify` enters the project image itself (no network,
  read-only workspace). In GitHub Actions the workflow runs the image and sets
  `LNG_VERIFY_IN_RUNTIME=1`.
- The declared image is the platform manifest
  `docker.io/library/node@sha256:12f54cafa58d0e96554ae05871e29663ff7241836377dc9a7916449b8adb062c`
  (Node.js 22 Alpine, linux/amd64), because gnostoa compares the observed
  platform manifest with the declaration.
- For `adoption-check`, `ci/verify` writes a container runtime observation
  (manifest, media type, configuration digest, platform).
- Capabilities `integration`, `smoke`, `extended` and `deployable_artifact`
  are false until a real suite or deployment exists.

## Consequences

- Docker is needed for authoritative local runs; `LNG_VERIFY_IN_RUNTIME=1`
  gives quick host runs that are not evidence.
- Updating Node.js means a reviewed change to the manifest and the GitHub
  variable `PROJECT_VERIFICATION_IMAGE` together.

---
type: Decision
title: Bootstrap the baseline with gnostoa
description: Selects durable Gnostoa v0.2.0 adoption with embedded knowledge and GitHub enforcement. The baseline is prepared locally and requires mechanical evidence, a protected Change Request, and accountable-owner disposition.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T22:00:00Z"
x-project-knowledge:
  id: lng.decision.0001-bootstrap-baseline
  owners:
    - human:ktogias
  relations:
    - kind: governs
      target: /project.md
    - kind: references
      target: /decisions/0005-pinned-runtimes-and-verification-route.md
    - kind: references
      target: /decisions/0007-github-repository-settings.md
---

# Bootstrap the baseline with gnostoa

## Context

The owner asked to build the game "with the help of gnostoa" and chose full
adoption including GitHub, with GitHub access configured only for this
repository (2026-11-26; provider settings in decision 0007). The directory
started empty, without Git or a remote. The initial local `main` commit
`7ec963e419ac599ae391e5f18e2534c0c8d49edb` is the empty bootstrap root.
The repository baseline was prepared on `bootstrap/baseline` at
`cac7f4879874fb3f5e734e8b01fd503776bb3a3b`. Subsequent PR commits revise it.

## Decision

- Guidance subject: `.knowledge-kit/guidance/workflows/bootstrap-new-project.md`
  and its linked workflows at commit `39aa4f25bdf46811600d4a0f6f9c0da52b73c542`.
- Toolkit source identity: gnostoa tag `v0.2.0`, commit
  `39aa4f25bdf46811600d4a0f6f9c0da52b73c542`, as the `.knowledge-kit`
  submodule; public-surface digest recorded in `.knowledge/kit.lock.yaml`.
- Published OCI identity:
  `ghcr.io/ktogias/gnostoa@sha256:f89bf32c0c4b86bac71fa008579b2385e6ae39bf4822f685479c4f2cc22bfca4`.
- Start with the core vocabulary only (no extra concept types or relations).
- Validate the staged candidate and retain the Gnostoa `adoption-check`
  bundle and its external commitment. Record the observed toolkit execution
  route and the project suite runtime with that evidence.
- After the owner authorizes publication, publish only the empty bootstrap root
  to create `main`, activate its protection, then open a baseline Change
  Request. The owner reviews the exact candidate and integrates it after
  the required candidate checks pass. The provider sequence and current
  state are in [decision 0007](0007-github-repository-settings.md).

## Consequences

- Every later change goes through a short-lived branch and a Change Request.
- Creating remote `main` from the empty root before activation is the single
  bootstrap exception. Application, knowledge and workflow changes follow
  the protected Change Request.
- Generated knowledge stays `draft` until the owner verifies it.
- Mechanical readiness, centralized enforcement and owner acceptance require
  their own evidence. The owner has deferred publication as of 2026-12-01.

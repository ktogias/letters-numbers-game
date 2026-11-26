---
type: Decision
title: Bootstrap the baseline with gnostoa
description: The repository adopts gnostoa v0.2.0 in full (pinned kit, profile, policies, CI); because the repository had no baseline commit or remote, the first baseline is prepared locally and integrated through its own protected Change Request once the remote exists.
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
---

# Bootstrap the baseline with gnostoa

## Context

The owner asked to build the game "with the help of gnostoa" and chose full
adoption including GitHub, with a token limited to this repository
(2026-11-26). The directory started empty, without Git or a remote. The
gnostoa change workflow allows "one explicit bootstrap Decision" for a
repository with no baseline commit or remote; protection becomes mandatory
immediately after the baseline is published.

## Decision

- Follow `.knowledge-kit/guidance/workflows/bootstrap-new-project.md` at the
  documentation identity of the pinned kit.
- Toolkit source identity: gnostoa tag `v0.2.0`, commit
  `39aa4f25bdf46811600d4a0f6f9c0da52b73c542`, as the `.knowledge-kit`
  submodule; public-surface digest recorded in `.knowledge/kit.lock.yaml`.
- Published OCI identity:
  `ghcr.io/ktogias/gnostoa@sha256:f89bf32c0c4b86bac71fa008579b2385e6ae39bf4822f685479c4f2cc22bfca4`.
- Start with the core vocabulary only (no extra concept types or relations).
- Prepare the baseline on a local branch. Once the remote exists: push an
  initial commit to `main`, protect `main` (no direct or force push, no
  deletion, Change Request, required `policy`, `fast` and `regression` checks,
  resolved conversations), then integrate the baseline through a Change
  Request at its tested head.

## Consequences

- Every later change goes through a short-lived branch and a Change Request.
- The first commit on `main` precedes protection; this is the single
  bootstrap exception recorded here.
- Generated knowledge stays `draft` until the owner verifies it.

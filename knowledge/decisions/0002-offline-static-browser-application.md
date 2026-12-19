---
type: Decision
title: Offline static browser application
description: The game is a static page of classic scripts with no build step or runtime dependencies, so it opens from disk on any laptop and also works from a static host.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T22:00:00Z"
x-project-knowledge:
  id: lng.decision.0002-offline-static-app
  owners:
    - human:ktogias
  relations:
    - kind: governs
      target: /systems/game-app.md
---

# Offline static browser application

## Context

The previous program was VB.net run from source on one person's machine. The
school hall may have no reliable network, the laptop may be anyone's, and the
association wants a program it keeps.

## Decision

- Plain HTML, CSS and JavaScript; no framework, bundler or package install.
- Classic `<script>` files instead of ES modules, because browsers block module
  scripts on `file://` pages.
- Logic modules use a small UMD wrapper so the same files run in Node.js tests.
- State is saved in `localStorage` when the browser permits storage for the
  page. An active countdown retains its deadline across a reload.

## Consequences

- Double-clicking `index.html` starts the game offline; a static host (for
  example GitHub Pages) can serve the same files.
- The word list is bundled as a local script. Load time depends on the laptop
  and browser used at the event.
- The browser application has no package dependencies. The Node and Gnostoa
  verification runtimes are pinned in [decision 0005](0005-pinned-runtimes-and-verification-route.md).

---
type: Project
title: Γράμματα & Αριθμοί – letters and numbers game for the school Christmas fair
description: An original Greek letters-and-numbers team game that the Parents' Association runs for about one hour on stage at the school Christmas fair, driven from one laptop and a projector.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T22:00:00Z"
x-project-knowledge:
  id: lng.project
  owners:
    - human:ktogias
  scope:
    - letters-numbers-game
  relations:
    - kind: contains
      target: /systems/game-app.md
    - kind: governed-by
      target: /decisions/0001-bootstrap-baseline-with-gnostoa.md
    - kind: governed-by
      target: /decisions/0007-github-repository-settings.md
    - kind: references
      target: /requirements/event-and-audience.md
    - kind: derived-from
      target: /sources/wikipedia-grammata-kai-arithmoi.md
---

# Γράμματα & Αριθμοί

## Why

Every year, near the end of the Christmas fair, the Parents' Association (ΣΓΚ)
runs a letters-and-numbers game for the older primary pupils. Until now a
volunteer brought his own VB.net program and ran it from source. The
association wants its own program that it keeps and can run without him
(owner request, 2026-10-01; testers are waiting).

The game uses the classic format mechanics (longest word from random letters;
reach a target from six numbers) under its own name and look. It is not a copy
of any television show.

## Scope

- Greek language, for pupils of grades Ε΄ and Στ΄ (one class of at most 25 per
  grade), with Γ΄ and Δ΄ as options. See
  [event and audience](requirements/event-and-audience.md).
- One laptop with a projector, operated by an adult; teams work on paper.
- Works offline: open `index.html` in a browser.

## Non-goals

- No online multiplayer, accounts or data about children.
- No recorded music or imagery from any television programme.

## Source authority

Owner-confirmed constraints govern event intent. Owner-reviewed decisions and
requirements govern the desired application behaviour. Code, executable tests
and provider observations show current behaviour and configuration. Conflicts
between intent and current behaviour are recorded and corrected through change
control. The setup research and Wikipedia are background sources for draft
claims. See [the decision index](index.md) for the applicable records.

## Open questions

- Who besides the owner will maintain the repository after the event?
- GitHub branch protection and the published candidate run are pending. See
  [decision 0007](decisions/0007-github-repository-settings.md).
- Licence for the application code (the word list keeps its MPL/GPL/LGPL terms).

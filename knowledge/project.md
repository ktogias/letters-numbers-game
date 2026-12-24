---
type: Project
title: Γράμματα & Αριθμοί – letters and numbers game for primary schools
description: A Greek and English letters-and-numbers team game for primary-school children in class or at school events, operated from one laptop and a projector.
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
    - kind: governed-by
      target: /decisions/0009-bilingual-primary-school-game.md
---

# Γράμματα & Αριθμοί

## Why

Primary-school children can practise vocabulary, numeracy and collaboration
through a reusable classroom game or school tournament. The application
should not depend on a particular organiser or computer.

The game uses the classic format mechanics (longest word from random letters;
reach a target from six numbers) under its own name and look. It is not a copy
of any television show.

## Scope

- Greek and English language modes, for primary-school pupils; presets focus
  on grades 3–6 and can be adapted to younger pupils. See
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

## Licensing

Original application code and associated application documentation are MIT under
[Decision 0011](decisions/0011-application-code-license.md); bundled datasets and
third-party materials retain their own terms.

## Open questions

- Who besides the owner will maintain the repository after the event?
- GitHub branch protection and the published candidate run are pending. See
  [decision 0007](decisions/0007-github-repository-settings.md).

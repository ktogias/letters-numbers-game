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

This independent classroom game takes inspiration from televised word and
number games. Research started with [Greek Wikipedia](sources/wikipedia-grammata-kai-arithmoi.md)
and included participant recollections on Retromaniax and international
comparisons in the [setup research](sources/setup-research-report.md).
The descriptive titles overlap with earlier uses. Independence refers to
the school project's origin and status, without claiming novelty of the
names or rules, official affiliation or rights clearance.

## Scope

- Greek and English language modes, for primary-school pupils; presets focus
  on grades 3–6 and can be adapted to younger pupils. See
  [event and audience](requirements/event-and-audience.md).
- One laptop with a projector, operated by an adult; teams work on paper.
- Works offline: open `index.html` in a browser.

## Non-goals

- No online multiplayer, accounts or remote collection of data. The browser
  stores the typed team names, title, answers and scores locally; use team
  names that do not identify children.
- No recorded music or imagery from any television programme.

## Classroom guidance

The [conditions of use, privacy and accessibility guide](../docs/use-and-care.md)
([Greek version](../docs/use-and-care.el.md)) describes the offline data
boundary, educator judgement, responsible distribution and accessibility
rehearsal. It is not a legal clearance determination or a claim of certified
accessibility conformance. The development history is not part of the school ZIP;
its wider publication and verification are owner decisions.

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

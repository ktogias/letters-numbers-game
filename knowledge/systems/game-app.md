---
type: System
title: Presenter game application
description: Offline single-page browser app (index.html + src/*.js + language-specific data files) that draws letters and numbers, times rounds, checks words and calculations, keeps match and bracket scores, and shows everything on the projector.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T22:00:00Z"
x-project-knowledge:
  id: lng.system.game-app
  owners:
    - human:ktogias
  relations:
    - kind: implements
      target: /requirements/letters-round.md
    - kind: implements
      target: /requirements/numbers-round.md
    - kind: implements
      target: /requirements/matches-and-tournament.md
    - kind: implements
      target: /requirements/projector-display.md
    - kind: governed-by
      target: /decisions/0002-offline-static-browser-application.md
    - kind: depends-on
      target: /decisions/0003-greek-word-list-from-hunspell.md
    - kind: governed-by
      target: /decisions/0004-child-friendly-default-parameters.md
    - kind: verified-by
      target: /decisions/0005-pinned-runtimes-and-verification-route.md
    - kind: governed-by
      target: /decisions/0009-bilingual-primary-school-game.md
    - kind: governed-by
      target: /decisions/0010-optional-proper-names.md
    - kind: governed-by
      target: /decisions/0012-configurable-classroom-word-filter.md
---

# Presenter game application

## Boundary

Pure game logic lives in UMD modules that run both as classic browser scripts
and under Node.js tests; the user interface is one module.

| Module | Responsibility |
|---|---|
| [index.html](../../index.html), [src/style.css](../../src/style.css) | Offline browser entry point and projector layout |
| [src/random.js](../../src/random.js) | Random draws and seeded random source for deterministic tests |
| [src/greek.js](../../src/greek.js) | Normalisation (no accents, final sigma), vowels and consonants |
| [src/letters.js](../../src/letters.js) | Letter bags, minimum vowels/consonants, word check, scoring, projector suggestions |
| [src/classroom.js](../../src/classroom.js) | Exact blocked and teacher-ruling word forms for the classroom filter |
| [src/numbers.js](../../src/numbers.js) | Number draw, operation-bounded solver, exactly reachable targets, calculation checker, scoring |
| [src/tournament.js](../../src/tournament.js) | Match formats, rounds, tiebreak, knockout bracket with byes |
| [src/dictionary.js](../../src/dictionary.js) | Word set with judge-accepted additions; `src/app.js` keeps one instance per language and name mode |
| [src/app.js](../../src/app.js) | Presenter/projector UI, timer, sounds, keyboard shortcuts, localStorage persistence |
| [data/words-el.js](../../data/words-el.js) | Generated word list, built by [tools/build-wordlist.py](../../tools/build-wordlist.py) |
| [data/projector-words-el.js](../../data/projector-words-el.js) | Approved spellings and plain Greek explanations for automatic projector suggestions |
| English word and suggestion files in `data/` | Separate English dictionary and curated classroom suggestions |
| Proper-name lists in `data/` | Language-specific supplemental entries; the judge resolves omissions |

## Evidence

- Unit tests (fast suite):
  [greek-letters](../../tests/unit/greek-letters.test.js),
  [numbers](../../tests/unit/numbers.test.js),
  [tournament](../../tests/unit/tournament.test.js).
- Regression tests: [word list](../../tests/regression/wordlist.test.js)
  integrity and [numbers properties](../../tests/regression/numbers-properties.test.js)
  (seeded solver/checker agreement and target constraints).
- [Classroom words](../../tests/regression/classroom-words.test.js): list
  hygiene and classification of every bundled inflection of reviewed stems.
- Run through [ci/verify](../../ci/verify).

- Real browser checks: [projector smoke](../../tests/browser/projector-smoke.cjs)
  via [ci/browser-smoke](../../ci/browser-smoke), required in the provider
  regression job; uses checksum-pinned Chrome plus exact Node version on the
  hosted runner, isolated profile and disabled page network. The Gnostoa
  Node adapter remains an OCI-pinned fast/regression route.

## Open questions

- Hearing the timer and reading the projection from the back row still needs
  human verification on the actual classroom equipment.

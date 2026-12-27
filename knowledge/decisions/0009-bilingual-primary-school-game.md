---
type: Decision
title: Bilingual game and primary-school documentation
description: Support Greek and English as complete offline play modes with independent language data, preserve started rounds and legacy saves, and publish English-first bilingual documentation for primary-school use.
status: draft
generated:
  by: openai/dot
  at: "2026-12-22T11:38:00Z"
x-project-knowledge:
  id: lng.decision.0009-bilingual-primary-school-game
  owners:
    - human:ktogias
  scope:
    - game language
    - public documentation
    - offline data
  relations:
    - kind: governs
      target: /project.md
    - kind: governs
      target: /requirements/letters-round.md
    - kind: governs
      target: /requirements/projector-display.md
    - kind: depends-on
      target: /decisions/0002-offline-static-browser-application.md
    - kind: depends-on
      target: /decisions/0003-greek-word-list-from-hunspell.md
    - kind: depends-on
      target: /decisions/0008-curated-projector-word-suggestions.md
---

# Bilingual game and primary-school documentation

## Context

On 2026-12-22 the owner requested English-first README and documentation in
both languages, an audience of primary-school children rather than a specific
organising association, and full Greek and English gameplay, including UI,
English dictionary and suggested words. This decision records the enduring
product choice and its rationale rather than only the [PR #1 implementation](https://github.com/ktogias/letters-numbers-game/pull/1).
The owner requested a separate Decision; the proposed implementation details
remain draft pending accountable review.

## Decision

- Retain the single offline static browser application. Saving the selected language in
  Settings switches the presenter interface, help, labels, validation feedback
  and default title. Greek remains the default for new and pre-language saves;
  user-supplied names and titles are not translated.
- Letter rounds use the selected alphabet, language-appropriate weighted tile
  bags, normalisation, word validation, keyboard input and curated suggestions.
  Greek and English word sets and learned approvals are independent. English
  bag calibration and migration are governed by
  [Decision 0013](0013-fair-draw-and-target-feasibility.md). English
  uses A–Z with A/E/I/O/U as vowels; Greek retains its existing rules. Both
  languages ignore spaces and hyphens for tile spelling comparisons, retaining
  alphabet checks and rejecting other punctuation. Numbers,
  scoring and tournament mechanics are shared.
- Freeze a letter round's language and proper-name policy upon drawing its first
  tile. Changing Settings may change the UI immediately but must not invalidate
  the active draw, accepted answers, history or scores. Next draws use new
  settings. A legacy started round defaults to Greek and names off.
- Preserve the Greek el_GR source and curated list, with reviewed common
  additions documented separately in Decision 0003. Add the separate
  [English dictionary](../../data/words-en.js) generated as the union of
  validated standard SCOWL en_US and en_GB-ise 2026.02.25 Hunspell data,
  with pinned archive/member hashes and licence notice. Both dialect
  spellings are accepted without preference; teacher discretion covers omissions.
  NOSUGGEST flags in either source exclude the corresponding forms. Explicit known
  abbreviation exclusions, and the exclusion of Roman numerals that are not
  also words, complement the pinned source filters; these filters are not
  exhaustive. Use a separate
  [English projector list](../../data/projector-words-en.js) following the
  curated-suggestion principle of Decision 0008. Never show arbitrary long
  dictionary matches as automatic classroom suggestions. No runtime network
  requests, dependencies on a live dictionary or child accounts.
- The [English README](../../README.md) is the default entry point, with a
  complete [Greek README](../../README.el.md) and equivalent classroom guides
  in [English](../../docs/classroom.md) and [Greek](../../docs/classroom.el.md).
  Keep English canonical project knowledge and one set of semantic concept IDs;
  public guides explain the same behavior in both languages. Present the game
  for primary schools in general, not a named event or association.

## Alternatives considered

- Translate only the interface and leave the Greek word engine: rejected; that
  would not allow an English vocabulary round.
- Two independent applications or an online translation/dictionary service:
  rejected; duplicates logic and tests or sacrifices offline use.
- Apply language changes to already drawn letters: rejected; could mix
  alphabets or alter a scored answer after the fact.
- Duplicate the canonical decision graph per language: rejected; risks
  inconsistent governing knowledge and duplicate IDs.

## Consequences

Both language assets are bundled in the one app. The English word list has its
own provenance and licence, and needs independent vocabulary review; its
filters are heuristic, not exhaustive or a guarantee of child-safe vocabulary.
Add another language only with a reviewed alphabet, word list and licence,
localised UI and round/persistence evidence. Revisit the one-app architecture
if asset size or offline responsiveness becomes unacceptable.

## Verification

[Letter unit tests](../../tests/unit/greek-letters.test.js),
[English data regression](../../tests/regression/wordlist-en.test.js),
[offline entry-point regression](../../tests/regression/projector-reveal.test.js)
and [numbers tests](../../tests/unit/numbers.test.js) check both alphabets,
word and calculation validation, legacy migration and round-language isolation.
The 6919901 candidate was also manually exercised in offline Chrome. This is
implementation evidence, not human acceptance or merge admission.

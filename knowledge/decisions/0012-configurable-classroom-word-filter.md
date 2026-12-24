---
type: Decision
title: Configurable classroom word suitability filter
description: Default to a non-exhaustive classroom suitability filter with exact bilingual forms and explicit teacher ruling on ambiguity, independently of dictionary eligibility.
status: draft
generated:
  by: openai/dot
  at: "2026-12-24T15:09:24Z"
x-project-knowledge:
  id: lng.decision.0012-configurable-classroom-word-filter
  owners:
    - human:ktogias
  scope:
    - letters round
    - classroom content suitability
  relations:
    - kind: governs
      target: /requirements/letters-round.md
    - kind: depends-on
      target: /decisions/0008-curated-projector-word-suggestions.md
    - kind: depends-on
      target: /decisions/0010-optional-proper-names.md
---

# Configurable classroom word suitability filter

## Context

The full spelling dictionaries are not child-suitability classifiers.
Bilingual probes at a531e1a confirmed that several Greek inappropriate
forms and ambiguous English forms can score. Automatic suggestions already
use independently curated lists. The owner asked for explicit teacher
judgement of ambiguous forms and then for configurability on 2026-12-24.

## Decision

- Default the classroom filter on in Settings, including older saves without
  the flag; freeze the chosen value at the first tile draw. Off restores
  the ordinary dictionary and names policy.
- Maintain small, reviewable exact normalized blocked and ambiguous lists
  in [src/classroom.js](../../src/classroom.js), not broad substrings or indiscriminate identity terms.
  Known unsuitable forms are rejected without override; ambiguous forms
  require a teacher to confirm an appropriate meaning valid under the
  round's names rule, or reject, before recording a score. A suitability
  ruling never learns the form, and prior learned or proper-name membership
  cannot bypass it. Edits invalidate the affected ruling.
- Greek is compared without accents. A blocked spelling that is also an
  ordinary school word (the plural of "mollusc", for example) belongs in the
  teacher-ruling list, because blocked forms have no appeal.
- For the stems reviewed in the
  [regression test](../../tests/regression/classroom-words.test.js), every
  bundled inflection is classified or explicitly recorded as innocent. Adult,
  medical and ethnic terms with a legitimate meaning need a ruling; slurs
  without one are blocked. This is an editorial choice for the owner to verify.
- Keep projector suggestions curated in both modes and exclude flagged
  forms even if accidentally added to a suggestion list.
- Suppress recognized flagged forms on verdict/reveal and mask exact flagged
  input, including after an affirmative ruling. A ruling changes eligibility
  and points, not visibility. This shared screen is not a private judge
  console: partial, unknown and contextual insults may still be visible.
  Screen paper answers before typing or blank the projector.
- Do not silently rewrite recorded scores on an older saved round.

## Consequences

Filtering may require teacher judgment and some unsuitable words may remain
unflagged. It changes eligibility only in rounds with the filter enabled.

## Evidence and limits

Bilingual unit tests, projector persistence and scoring regression tests,
and real offline browser smoke verify the known forms, controls, frozen
settings, explicit approval and reload. The classifications are deliberately
non-exhaustive editorial choices, not a general profanity or semantic
classifier. The accountable teacher retains responsibility for suitability.

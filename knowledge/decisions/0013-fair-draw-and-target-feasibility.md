---
type: Decision
title: Fair drawing and child-appropriate target options
description: Draw the first choosing team and bracket positions once, constrain grade 3 large-number choices, avoid provably infeasible settings, and calibrate the English finite tile bags without changing started rounds.
status: draft
generated:
  by: openai/dot
  at: "2026-12-27T20:51:00Z"
x-project-knowledge:
  id: lng.decision.0013-fair-draw-and-target-feasibility
  owners:
    - human:ktogias
  scope:
    - matches and tournament
    - numbers targets
    - English letter distribution
  relations:
    - kind: governs
      target: /requirements/matches-and-tournament.md
    - kind: governs
      target: /requirements/numbers-round.md
    - kind: governs
      target: /requirements/letters-round.md
    - kind: depends-on
      target: /decisions/0004-child-friendly-default-parameters.md
    - kind: depends-on
      target: /decisions/0009-bilingual-primary-school-game.md
---

# Fair drawing and child-appropriate target options

## Context

The baseline always chose the first entered team in the first round and gave
the earliest entered bracket teams any byes. A three-round standard match
necessarily has one more opportunity for its first chooser; the six-round
final can balance both kinds of round. A grade 3 target is deliberately
reachable and small, but a draw with four large numbers often scores without
an expression. English tile weights had not been calibrated against the actual
bundled word types. The owner requested implementation following the
[review of 2a83c21](https://github.com/ktogias/letters-numbers-game/pull/1#issuecomment-8129708187).

## Decision

- Draw the first chooser uniformly from the two team IDs exactly once when
  creating a new match through the UI. Alternate thereafter, including
  tiebreaks; undo and reload keep the original draw. In standard matches the
  additional choice is therefore allocated at random. In finals each team
  chooses twice in letters rounds and once in numbers rounds. Old snapshots
  missing this field retain their original first chooser (slot 0).
- Draw a uniform permutation of stable team IDs when creating a bracket by
  default. Allocate byes and pair opponents from that permutation, spreading
  byes as before when possible. The selected positions are saved, not redrawn
  on reload or winner correction. Retain an explicit entered-order option
  for an agreed external draw or planned classroom pairing. Names, head
  starts and grade formats stay attached to their original team IDs.
- Cap the grade 3 preset at two large numbers; expose a configurable 0–4
  limit, default 4 for the other presets, frozen once the draw starts. Do not
  change the scoring tiers, a valid single-tile answer, or a started round.
- Reject settings in which no permitted choice can produce a target under
  the preflight, and offer only choices not proven impossible. For one
  operation, enumerate legal pairs and verify that the remainder of the
  draw can be filled without including the target. For more operations,
  rule out choices whose largest possible product is below the lower
  target bound. This is a necessary bound, not a proof of reachability.
  The bounded draw-and-solve loop still verifies the actual target and can
  fail; the presenter may retry or change Settings. A saved legacy
  impossible configuration can be corrected without losing the match.
- Calibrate the English bag using normalized letter-type occurrences in the
  bundled ordinary word list, separately for vowels and consonants (Y is a
  consonant). Keep the 42 and 56 tile bag sizes. Give each letter one tile,
  then allocate each remaining tile to the largest deficit from its exact
  proportional quota, breaking ties in alphabetical order; see the constants
  in `src/letters.js`. This is type-frequency calibration, not evidence of
  vocabulary frequency in children's reading. Preserve the old distribution
  for any already started English draw with no version field; new draws
  use version 2. Classroom filtering and curated suggestions do not change.

## Evidence and limits

- With the seeded generator at seed 12345, 1,000 draws for each choice of
  0, 1, 2, 3 and 4 large numbers in the grade 3 rules (5 tiles, target
  11–100, at most 2 operations), the percentage of draws having at least
  one tile within 10 of the target was 18.7%, 43.6%, 63.1%, 78.9% and 99.4%.
  The new cap mitigates the problem; it does not eliminate single-tile
  points. The existing target algorithm excludes exact drawn tiles.
- The 64,071-form US/GB English candidate list used for calibration gave
  total variation distance from the corpus character distribution
  0.0452 → 0.0141 for the vowel bag and 0.1373 → 0.0709 for consonants.
  In 200 pseudorandom draws per bag version and length, using seed 7654321
  and a fixed 3/4 or 4/5 vowel/consonant split, mean longest eligible
  dictionary-word length increased from 5.43 to 5.65 and 6.665 to 6.89
  respectively. These samples are only checks against an ordinary lexicon,
  not a classroom content classification, learning outcome, or guarantee
  of comparable difficulty between languages.
- Unit cases verify injected randomness, stable IDs and saved chooser, old
  bag removal, feasible choices and forbidden cap. Browser-state and
  [offline Chrome](../../tests/browser/projector-smoke.cjs) tests verify
  the live setup and preset controls, reload, and existing behavior.
  [Calibration regression](../../tests/regression/english-bag.test.js)
  checks that the current generated English list remains better matched by
  the calibrated bags than by the legacy ones.

## Consequences

The owner may refine grade presets after a real classroom rehearsal. The
calibration is fixed to keep runtime dictionary loading independent of draws;
recalibrate in a new change if the lexicon changes substantially.

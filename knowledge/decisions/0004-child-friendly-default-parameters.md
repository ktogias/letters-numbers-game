---
type: Decision
title: Child-friendly default parameters
description: Defaults for Ε΄–Στ΄ are 9 letters with at least 4 vowels and 4 consonants, 60 s for letters, 90 s for numbers, and six numbers with targets 101–500 reachable within 3 operations. Presets cover Γ΄, Δ΄, Ε΄–Στ΄, the final and practice.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T22:00:00Z"
x-project-knowledge:
  id: lng.decision.0004-default-parameters
  owners:
    - human:ktogias
  relations:
    - kind: governs
      target: /requirements/letters-round.md
    - kind: governs
      target: /requirements/numbers-round.md
    - kind: derived-from
      target: /sources/setup-research-report.md
---

# Child-friendly default parameters

## Context

Television rules (30–45 s, targets up to 999, only the better answer scores)
are tuned for adult contestants. The players are 10–12 years old, work in teams
on paper and perform in front of parents. The research notes estimate that
with targets 100–999 an exact answer within 3 operations exists in fewer than
half of the draws, against about 61–63 % for 100–500.

## Decision

| Setting | Default | Range in app |
|---|---|---|
| Letters per round | 9 | 6–10 |
| Minimum vowels / consonants | 4 / 4 | 1–6 / 1–7 |
| Numbers per round | 6 | 4–6 |
| Maximum large numbers | 4 (2 for Γ΄) | 0–4 |
| Thinking time, letters | 60 s | 10–180 s |
| Thinking time, numbers | 90 s | 10–180 s |
| Target range | 101–500 | Lower bound 10–999, upper bound 20–999, lower bound strictly below upper bound |
| Max operations for the target | 3 (always exactly reachable) | 1–5 |
| Regular-round scoring | each valid answer eligible | Own score or classic, which restricts scoring to the best answers |

Presets in the settings dialog (from the research report's parameter table):

| Preset | Letters | Min V/C | Numbers | Max large numbers | Letters / numbers time | Target | Max operations |
|---|---|---|---|---|---|---|---|
| Γ΄ | 7 | 3 / 3 | 5 | 2 | 90 s / 90 s | 11–100 | 2 |
| Δ΄ | 8 | 4 / 4 | 6 | 4 | 90 s / 90 s | 101–300 | 3 |
| Ε΄–Στ΄ (default) | 9 | 4 / 4 | 6 | 4 | 60 s / 90 s | 101–500 | 3 |
| Τελικός | 9 | 4 / 4 | 6 | 4 | 60 s / 90 s | 101–500 | 4 |
| Δοκιμαστικός γύρος | 9 | 4 / 4 | 6 | 4 | 45 s / 60 s | 101–300 | 2 |

The Γ΄ preset limits large-number choices to two; the rationale and quantitative
probe are in [Decision 0013](0013-fair-draw-and-target-feasibility.md). The
initial Γ΄ preset was an inference, not measured: it follows documented child
variants (7 letters, 5 numbers, targets 11–100 in "Countdown Junior"; NRICH
levels with fewer cards for ages 7–14) and the Γ΄ curriculum (multiplication
table, division by one digit). See the format-rules notes of the research.

The research found that 9-letter draws with 4–5 vowels give the longest
best words (simulation on el_GR), hence 4 / 4.

## Consequences

- Every displayed target has an exact answer within the configured maximum,
  which defaults to 3 operations. If no target is found within the draw retry
  budget, the presenter can retry or change the settings before drawing again.
- In own scoring, teams can both earn points. In numbers, distances in the
  same tier earn the same points. A tiebreak uses the separate rule in
  [matches and tournament](../requirements/matches-and-tournament.md).
- The owner should confirm the defaults after a rehearsal with the testers.

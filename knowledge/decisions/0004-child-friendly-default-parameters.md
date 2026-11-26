---
type: Decision
title: Child-friendly default parameters
description: Defaults for pupils aged 10–12 are 9 letters with at least 4 vowels and 4 consonants, 60 s for letters, 90 s for numbers, targets 101–500 reachable within 3 operations, and every valid answer scoring; presets cover Δ΄, the final and a practice round; all are configurable.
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
| Thinking time, letters | 60 s | 10–180 s |
| Thinking time, numbers | 90 s | 10–180 s |
| Target range | 101–500 | 10–999 |
| Max operations for the target | 3 (always exactly reachable) | 1–5 |
| Scoring | every valid answer scores | or classic: only the best |

Presets in the settings dialog (from the research report's parameter table):

| Preset | Letters | Min V/C | Numbers | Letters / numbers time | Target | Max operations |
|---|---|---|---|---|---|---|
| Γ΄ | 7 | 3 / 3 | 5 | 90 s / 90 s | 11–100 | 2 |
| Δ΄ | 8 | 4 / 4 | 6 | 90 s / 90 s | 101–300 | 3 |
| Ε΄–Στ΄ (default) | 9 | 4 / 4 | 6 | 60 s / 90 s | 101–500 | 3 |
| Τελικός | 9 | 4 / 4 | 6 | 60 s / 90 s | 101–500 | 4 |
| Δοκιμαστικός γύρος | 9 | 4 / 4 | 6 | 45 s / 60 s | 101–300 | 2 |

The Γ΄ preset is an inference, not measured: it follows documented child
variants (7 letters, 5 numbers, targets 11–100 in "Countdown Junior"; NRICH
levels with fewer cards for ages 7–14) and the Γ΄ curriculum (multiplication
table, division by one digit). See the format-rules notes of the research.

The research found that 9-letter draws with 4–5 vowels give the longest
best words (simulation on el_GR), hence 4 / 4.

## Consequences

- Every numbers round has a reachable exact answer of at most 3 steps.
- Matches are less zero-sum; the better answer still earns more points.
- The owner should confirm the defaults after a rehearsal with the testers.

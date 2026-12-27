---
type: Decision
title: Younger grades and mixed-grade matches
description: Grades Γ΄ and Δ΄ may play with their own presets; matches stay same-grade where possible, then adjacent grades merge, then teams mix grades, and only as a last resort a younger team plays an older one with a head start calibrated in the class practice.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T23:00:00Z"
x-project-knowledge:
  id: lng.decision.0006-younger-grades
  owners:
    - human:ktogias
  relations:
    - kind: governs
      target: /requirements/event-and-audience.md
    - kind: governs
      target: /requirements/matches-and-tournament.md
    - kind: derived-from
      target: /sources/setup-research-report.md
---

# Younger grades and mixed-grade matches

## Context

The owner wants grades Γ΄–Δ΄ to be able to play if they want to, or when the
older grades do not provide enough teams (2026-11-26). The report cites US
mathematics norms for the Δ΄–Στ΄ transitions. They motivate same-grade pairing.
The same-draw disadvantage for Γ΄ against Στ΄ is an inference, and the class
practice is the basis for setting any head start.

## Decision

In order of preference:

1. **Same-grade duels** with the grade's preset (Γ΄, Δ΄, Ε΄–Στ΄). In a relay
   of houses, play grade blocks from the youngest up, so the operator changes
   the preset once per block.
2. **Adjacent grades merged into one level** when a grade has a single team:
   Γ΄+Δ΄ play as "μικροί" with the Γ΄ preset by default. Choose Δ΄ only if the
   class practice demonstrates it is suitable for the younger team, announce
   the selected preset before play and use it for all equivalent matches.
   Ε΄+Στ΄ play as "μεγάλοι" with their shared preset.
3. **Mixed-grade teams** when the bracket needs more teams, following the UKMT
   Team Maths Challenge rule of a cap on older pupils per team (there: at most
   2 of the older year in a team of 4). This is an example, not a prescribed
   cap for every possible roster. For other team sizes or more than two grades,
   agree and announce a symmetric grade distribution and team-size rule before
   forming teams; if that cannot be achieved, prefer the other documented options.
4. **Head start** ("αβάντζ") only when a younger team must play an older one.
   The app supports starting points per team. In a tournament they apply to
   all of that team's matches, so use them only where every opponent is older;
   otherwise run separate tournaments per grade. Suggested starting value: about
   2 points per round per grade of difference (for example 6 points for Δ΄
   against Ε΄ in a Γ-Γ-Α match). This value is an assumption; calibrate it in
   the class practice before the event.

## Consequences

- Extending the setup report's optional one-hour event example to four grades,
  this decision estimates about eight or nine short duels, subject to a rehearsal and
  allowance for opening, awards and buffer time. The estimate is not a
  product requirement. For stage formats, if not every volunteer can play,
  provide class practice and audience play-along sheets.
- A head start is visible on the scoreboard, so the audience understands it.

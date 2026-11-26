---
type: Requirement
title: Matches and tournament
description: Two teams play a match of a chosen format (short Γ-Α, standard Γ-Γ-Α, final Γ-Γ-Α-Γ-Γ-Α, or free play), optionally with a head start for a younger team; ties go to an extra numbers round; a knockout bracket for 2–16 teams with byes advances winners and survives page reloads.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T22:00:00Z"
x-project-knowledge:
  id: lng.requirement.matches-and-tournament
  owners:
    - human:ktogias
  relations:
    - kind: references
      target: /requirements/event-and-audience.md
---

# Matches and tournament

## Required behaviour

1. Match formats: short (letters, numbers), standard (letters, letters,
   numbers, the repeating block of the 1976–81 Greek show), final (standard
   twice), and free play where the presenter picks every round and nobody wins.
2. A match tied after its rounds continues with numbers rounds until one team
   leads.
3. The presenter can undo the last round and correct a score by ±1.
4. Each team may get a head start ("αβάντζ", starting points) for a match or
   for all its bracket matches; it is shown next to the team name and is not
   removed by undo.
5. Knockout bracket for 2–16 teams, paired in the order entered; byes go to the
   first teams and are spread so that a team with a bye meets the winner of a
   played match. The last round uses the final format.
6. All state (settings, bracket, current match and round, judge-accepted words)
   is saved in the browser so a reload during the event loses nothing.

## Evidence

[tests/unit/tournament.test.js](../../tests/unit/tournament.test.js).

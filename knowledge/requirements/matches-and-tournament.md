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
   numbers), final (standard twice), and free play where the presenter picks every round and nobody wins. The app
   draws the first choosing team once for a new match; choices alternate
   and the saved field survives undo and reload (legacy slot 0). See
   [Decision 0013](../decisions/0013-fair-draw-and-target-feasibility.md).
2. A match tied after its regular rounds continues with numbers rounds. The
   uniquely closest valid answer earns one point and wins. Equal distances or
   two invalid or missing answers lead to another round. A fixed tiebreak
   requires no carried score deductions and equal visible scores before
   scoring; reconcile carried deductions explicitly, or offset them with
   +1, and restore the tie if necessary. The relay in
   [event and audience](event-and-audience.md) deliberately leaves a tied
   final before this round and decides on combined totals.
3. The presenter can undo the last round and correct a score by ±1. Undo
   reverses that round’s recorded learned-word additions or removals, if
   available; it does not guess about older rounds without that metadata.
   Undo replays the undone round's type. If a later unscored round is open,
   confirmation explicitly warns that its draw, answers and timer are discarded;
   cancelling preserves the current round.
   A displayed score never drops below zero through correction or undo.
   Manual corrections are recorded separately from round points and the head
   start; undo and same-draw rescore preserve them. Any carried deduction
   below zero is made visible and deducted from subsequent points. Before
   explicit finalization, the result preview always permits returning to
   the match. See [Decision 0015](../decisions/0015-validated-game-state-and-reversible-operation.md).
4. Each team may get a head start ("αβάντζ", starting points) for a match or
   for all its bracket matches; it is shown next to the team name and is not
   removed by undo.
5. Knockout bracket for 2–16 teams. Byes are spread
   so that a team with a bye meets a first-round winner when possible.
   The default is now a random permutation of stable team IDs; the entered-order
   option preserves prearranged pairings. The first teams in the selected
   ordering receive any byes. The last round uses the selected
   final format. The operator can give an already played match to its other
   team. After a confirmation that names both teams, the app clears every later
   result that depended on the old winner, including a dependent active match.
6. With browser storage available, settings, bracket, current match and round,
   active countdown deadline and judge-accepted words survive a reload. Validate
   bracket topology, winner fields, active match references, canonical round
   order, historical round types and bounded points, and score accounting
   through the same semantic validation boundary before restoring or importing.
   Validate the active draw and, for a revealed round, the latest recorded
   evidence against answers, results and points. A previously saved numbers
   round may have a target equal to one of the drawn tiles (see the explicit
   saved-draw exception in [numbers round](numbers-round.md)); new draws do
   not generate such a target. Earlier history does not retain full
   historical answer/rule evidence, so it cannot be re-adjudicated.
   If a local running round has a positive safe-integer deadline beyond
   the frozen duration plus tolerance, but all other evidence is coherent,
   recover the same draw in ready phase and retain scores and bracket.
   The teacher must confirm recovery with a verified original backup before
   deliberately starting a fresh timer; correcting the device clock and
   reloading also remains possible. Invalid imports still fail closed;
   a running imported deadline must also remain valid at confirmation and
   immediately before replacement after the destination backup.
   An invalid local snapshot leaves its original bytes intact and shows an
   explicit recovery warning; ordinary navigation cannot overwrite it.
   Explicit new saving requires confirmation and a separate verified backup,
   and fails closed if backup storage is unavailable or a newer snapshot is
   detected. Invalid import files are rejected before replacement, leaving
   the current local save and the selected file unchanged.

## Evidence

[Tournament unit tests](../../tests/unit/tournament.test.js),
[projector regression tests](../../tests/regression/projector-reveal.test.js) (restore, saved deadlines, recovery and learning undo),
and [browser smoke](../../tests/browser/projector-smoke.cjs) (reload and countdown in real Chrome).

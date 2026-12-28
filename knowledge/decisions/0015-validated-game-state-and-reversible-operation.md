---
type: Decision
title: Validated game state and reversible operator workflow
description: Check semantic consistency at saved-game boundaries, retain explicit score adjustments and setup edits, and make the result preview reversible until finalization.
status: draft
generated:
  by: openai/dot
  at: "2026-12-27T21:56:00Z"
x-project-knowledge:
  id: lng.decision.0015-validated-game-state-and-reversible-operation
  owners:
    - human:ktogias
  scope:
    - persistence
    - match scoring
    - operator workflow
  relations:
    - kind: references
      target: /decisions/0014-offline-operation-and-classroom-distribution.md
    - kind: governs
      target: /requirements/matches-and-tournament.md
    - kind: governs
      target: /requirements/projector-display.md
    - kind: governs
      target: /requirements/numbers-round.md
---

# Validated game state and reversible operator workflow

## Context

The 27 December independent review of `c629da146c6c317011260fd6794c4d6ee467d4d0`
reproduced three classes of problems beyond passing local and hosted tests:

- A saved standard match could substitute an empty or differently ordered
  regulation sequence. An empty sequence with unequal scores could show
  a winner before any round; a revealed round could also disagree with
  recorded history. Imported numbers could include values impossible in
  a real draw, including unsafe arithmetic results.
- In a normal short match, scoring 10 points and manually subtracting one
  removed the same-draw correction control. The subsequent result preview
  exposed only finalization, with no route back to the match.
- Both setup forms lacked direct Settings/Rules access. In real Chrome, an
  operator entering teams and returning Home to change difficulty lost the
  unsubmitted form when reopening setup. The related [Codex finding](https://github.com/ktogias/letters-numbers-game/pull/1#discussion_r5068611393)
  described an in-place modal path not yet available in the original UI.

The owner requested implementation of these three priority corrections.
The prior external review concerned an earlier head; its optional stage
features do not change the generic educational scope. This Decision is
proposed knowledge, not owner semantic acceptance or merge authority.

## Decision

1. Apply shared shape and semantic validation to both local restoration
   and imported game snapshots. Check canonical regulation sequence,
   historical round types and bounded awarded points, score accounting,
   and match/bracket references. For the active round, check legal draw
   and frozen rules, and latest reveal/answer/result linkage and safe
   arithmetic. A saved numbers round with a physically drawn tile as its
   target is an explicit coherent legacy exception, including a verified
   zero-operation solution; new draws never choose such a target.
   Earlier historical rounds do not retain all evidence needed for
   independent re-adjudication.
   Do not treat arbitrary JSON as authentic game evidence. A contradictory
   **local** saved state is preserved byte-for-byte for explicit recovery
   rather than silently reconstructing its match outcome. An invalid
   imported file is rejected before replacement; the selected file and
   current local save remain unchanged. No released older save
   format is owed compatibility; preserve compatible, unambiguous fields
   without guessing unknown outcomes. In particular, do not treat an
   unreleased save's unchecked unknown/name-only answer as already adjudicated,
   or restart a running round with no valid deadline. Such contradictions
   enter explicit recovery when restoring local state, or are rejected on
   import without changing the existing save.
   A positive safe-integer local countdown deadline beyond the configured
   duration plus tolerance is a distinct possible device-clock discrepancy.
   Validate the entire running state with a bounded scratch deadline, then
   validate the same draw in ready phase. Preserve match, bracket and original
   bytes; only explicit recovery with a verified backup permits a fresh
   teacher-started countdown. No elapsed time is guessed and invalid imports
   retain the strict deadline bound, rechecked at confirmation and again
   immediately before replacing the current save after its backup.
   Reject unsupported top-level game
   and version-envelope fields, and bound individual keys and text values.
   The existing 2 MiB import size and structural budget remain transport
   limits, not an arbitrary limit on legitimate round history or learned
   vocabulary. Explicit recovery preserves the original and validates the
   sanitized replacement before saving.
2. Record manual score corrections separately from head starts and recorded
   round points. Recalculate the score from those components. Undo and
   same-draw correction reverse only the recorded round and its verified
   learning; they retain explicit manual adjustments. A negative raw
   balance is displayed as zero with the carried deduction made visible.
   Subsequent points or a +1 correction offset it; do not silently discard
   the deduction, and disallow a further deduction at zero. Before entering
   or scoring a fixed-format tiebreak, explicitly reconcile any carried
   deductions with a confirmation naming teams and amounts, or offset them
   through +1. This preserves the unique closest answer's one-point win.
   If an operator changes the visible scores to unequal values during a
   tiebreak, require restoring the tie before scoring it.
   The result preview always permits returning to the match until explicit
   finalization, even when same-draw correction is unavailable. A verified
   finalization advances the bracket or returns Home, as before.
3. Keep unsubmitted setup drafts local to the current running app, distinct
   for single matches and tournament setup. Retain raw inputs and selected
   formats/order through navigating to Settings/Rules and back (including
   saving/canceling a modal). Offer these controls directly and provide an
   explicit discard/reset choice. Validate the numeric head starts at
   submission; do not save or export uncommitted draft names or setup choices.
   Successful creation clears that setup draft. Existing saved progress
   is replaced only through the established confirmation boundary.

## Consequences

### Rationale and limits

Checking only JSON shape cannot ensure score/history or rules consistency.
The game is an offline operator tool, not an authenticated competition
system. A semantic validator detects inconsistent states, but does not
establish honesty or prevent deliberate editing of a self-consistent file.
A score adjustment is an independent operator decision, not a component of
one arbitrary round; a visible carried deduction makes correction reversible
without concealing a change to the score.

Setup is an editing workflow, not an implicit game save. Retaining in-memory
inputs across an incidental modal or Back/Home transition avoids re-entry
without exposing unconfirmed labels in exports. Reset, successful creation,
reload, and game-data deletion remain explicit lifecycle boundaries.

## Verification and rollback

Cover import and startup rejection of wrong sequences, contradictory results,
invalid tile multisets and unsafe arithmetic, exact prior-byte preservation,
and valid reachable round and tournament states. Exercise manual correction,
head start, undo and rescore after a decrease and an always-reversible
result preview. Exercise both setup forms with raw draft values, selections,
settings/rules, cancel, discard/reset and submission including the actual
local-file Chrome entry point. Run the pinned policy, fast and regression
checks and the extracted ZIP smoke on the exact candidate before integration.
Keep accountable-owner semantic disposition distinct from technical evidence.
Rollback by reverting the affected change through the reviewed PR; retain
compatible exports and recovery copies rather than overwriting them.

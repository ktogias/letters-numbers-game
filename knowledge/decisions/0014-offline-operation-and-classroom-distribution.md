---
type: Decision
title: Reliable offline operation and classroom distribution
description: Keep the offline entry point, load dictionaries on demand without weakening scoring, protect saved state and document the practical boundaries of school use.
status: draft
generated:
  by: openai/dot
  at: "2026-12-27T20:42:00Z"
x-project-knowledge:
  id: lng.decision.0014-offline-operation-and-classroom-distribution
  owners:
    - human:ktogias
  scope:
    - offline operation
    - classroom distribution
    - persistence
  relations:
    - kind: references
      target: /decisions/0002-offline-static-browser-application.md
    - kind: references
      target: /decisions/0011-application-code-license.md
    - kind: governs
      target: /requirements/projector-display.md
    - kind: governs
      target: /requirements/letters-round.md
---

# Reliable offline operation and classroom distribution

## Context

The earlier [publication review](https://github.com/ktogias/letters-numbers-game/pull/1#issuecomment-8127694104)
and [subsequent game review](https://github.com/ktogias/letters-numbers-game/pull/1#issuecomment-8129708187)
identified publication boundaries, user-interface mistakes and heavyweight
startup at candidate `2a83c2152ee36a2bcd9636912647d79925377e67`.
The accompanying [operator review](https://github.com/ktogias/letters-numbers-game/pull/1#issuecomment-8129735989)
identified repeat-key and absent-word adjudication defects. On 27 December
the owner requested implementation of all confirmed findings and renewed
review convergence.

The baseline includes both large generated language lists even for a
numbers-only session. A local Chrome characterization found about 560 ms
until the page load event and 24.7 MiB JavaScript heap after collection in
one fresh-profile run. Separate probes found that a classic script can
be inserted dynamically under `file://` while offline, and that a missing
local script rejects rather than yielding an available dictionary.
These results describe the original page and isolated loader probes, not
an integrated performance comparison or a guaranteed timing for school
devices.

## Decision

- Preserve the self-contained classic-script offline application of
  [Decision 0002](0002-offline-static-browser-application.md). Load the
  selected dictionary when the letters workflow requires it, not both
  languages at page startup. A numbers-only session needs neither.
  Cache a successful per-language initialization; coalesce simultaneous
  requests, surface loading and retryable failure, and never let absent
  dictionary data be treated as an empty or permissive dictionary. No
  remote request is needed to play.
- The active or restored round's frozen language and word policy govern
  lookup, suggestions and scoring. Undo uses the historical round's
  language and names mode to reverse remembered-word changes. Preserve
  saved approvals when a language has not been loaded. The deadline must
  not be reset by a reload or deferred lookup; a new timed letters round
  must not begin before its required data are ready.
- One physical shortcut press invokes at most one action, including
  activation on a focused button. Text entry may still repeat normally.
  A repeated pointer click after a phase/view/dialog transition cannot
  activate the replacement control under the pointer. Account for a reset
  click count using a bounded same-location check; do not throttle keyboard
  activation, independent pointer clicks, score adjustments or keypad input.
  Scoring a formable word not in the applicable lists requires explicit
  adjudication before recording points. Preserve the classroom filter and
  the distinction between round-only and remembered approval.
- Keep local saved state separate from distributable files. Provide user
  access to export, validated import and bounded deletion of this game's
  keys (including recovery copies); preserve earlier saved bytes on validated
  file import and explicit recovery of a rejected save, and refuse a detected
  stale-tab overwrite. With a valid save, starting a single match or new
  tournament may replace existing match and bracket progress after explicit
  confirmation. Free play retains the bracket and replaces an active match
  only after confirmation. These ordinary replacements do not create an
  automatic backup; export first if needed. Ordinary play cannot overwrite
  a rejected save.
  This is conflict detection, not a cross-document locking protocol.
  Imported data and downloaded exports should be handled as potentially
  identifying data. Scope deletion to game-owned storage, never other
  applications or downloaded files.
- Keep the owner-selected titles and independent classroom origin visible.
  Include bilingual use, privacy and accessibility guidance in the school
  ZIP. These documents describe practical boundaries and the respective
  licences; they do not assert title rights clearance, legal certification
  or comprehensive accessibility conformance. Exclude research and
  history from the classroom package without rewriting the development
  repository's historical records.

## Consequences

### Alternatives and rationale

Keeping eager acquisition is simpler but consumes unnecessary time and
memory. Fetching network data, using module imports under local-file
origins, or introducing a bundler or service changes the established
offline entry point. Local script acquisition can be tested using the
same page that teachers open. Dropping unavailable word checks or using
an empty dataset would change outcomes silently and is not acceptable.

A general rewrite of the game or repository policy was not supported by
complexity metrics alone. The goal is narrowly evidenced corrections and
explicit rules, preserving the approved knowledge-verification workflow.

## Verification and rollback

- Extend the existing
  [browser smoke](../../tests/browser/projector-smoke.cjs) and focused
  [projector regressions](../../tests/regression/projector-reveal.test.js)
  to distinguish missing or delayed dictionaries, language switching,
  restoration and undo, repeated shortcut events, explicit rulings and
  local-save operations from their baseline failure modes. Check local
  script acquisition with blocked page networking. No stale score
  recording or silent loss of learned words is acceptable.
- Build the ZIP using the [school package builder](../../tools/build-school-package.py).
  The [package tests](../../tests/school-package.py) check the allowlist,
  declared local assets, relative documentation links, original notices
  and absence of unrelated files. Re-run the offline smoke on the
  extracted archive; record the exact archive checksum and candidate.
- Run the declared knowledge/policy and project suites; inspect the latest
  candidate, its actual test results and all new reviewer findings. Browser
  and classroom limitations must remain explicit. Actual integration
  evidence belongs to the reviewed candidate and not to this decision's
  dated baseline characterization. Retain the accountable-owner
  verification boundary in [Decision 0007](0007-github-repository-settings.md).
- If regression evidence fails, stop publication and fix or revert the
  offending change through a reviewed change request; preserve original
  data and recovery copies. An earlier app version may not understand new
  saved-game fields, so do not simply overwrite or discard a new save
  while testing a rollback. A tested previous package and its compatible
  backup are the fallback.

This is generated draft knowledge. It does not record an owner approval,
a merged revision or current release evidence.

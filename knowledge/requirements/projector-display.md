---
type: Requirement
title: Projector display and operation
description: The projector view must be legible from the back of a school hall, show round, teams, scores, timer, tiles, target, answers, best solution, bracket and winner, and be operable by one adult with buttons or keyboard shortcuts.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T22:00:00Z"
x-project-knowledge:
  id: lng.requirement.projector-display
  owners:
    - human:ktogias
  relations:
    - kind: derived-from
      target: /sources/setup-research-report.md
    - kind: governed-by
      target: /decisions/0009-bilingual-primary-school-game.md
---

# Projector display and operation

## Required behaviour

1. Large type and high contrast on a dark background; team colours blue and
   orange with fixed left/right positions; valid/invalid shown with ✓/✗ and
   words, never colour alone.
2. Standard game screens, including the 16-team bracket and the settings
   dialog, fit a 16:9 display at 1600×900. Long or unusual text can wrap.
3. Always visible during a match: team names, scores, stage (e.g. semi-final),
   round number and round type, and which team chooses.
4. Countdown timer with a ring, warning colour in the last 10 seconds, ticks in
   the last 5 and an end chime (generated tones only), and a "silence in the
   audience" cue. After reload or autoplay blocking, explicitly offer sound
   activation without changing the saved deadline; never queue missed cues
   on a suspended audio clock.
5. Operator controls: F vowel, S consonant, 0–4 large numbers, Space start
   timer, Enter score/reveal or advance a fixed-format match (in free play
   explicitly choose the next round type); on-screen tiles and keypads to type answers without
   a physical keyboard. A displaced or sustained pointer burst in a vacated
   phase control's screen footprint must not activate its replacement after a
   re-render (including leaving the reveal screen or starting a draw). The
   brief ambiguity ends after a quiet interval, a distinct click elsewhere,
   or fresh keyboard/assistive input. A deliberate repeat after that interval
   and rapid same-phase tile, keypad and score adjustments remain available. Greek mode maps Latin keys with Greek-letter equivalents
   (Q has no equivalent and remains invalid), and English mode takes Latin letters. Interface labels, help, settings and verdicts
   follow the selected UI language; active letter rounds retain their own
   alphabet and word policy. Help shows the active round’s frozen rules for
   its type, with the other type showing the next settings.
6. A reversible winner preview per match, with a way back to the match
   until explicit finalization, and a champion banner on the bracket.
   Preserve unsubmitted setup form edits across Settings/Rules and
   Home/re-entry, separately for each form. Offer direct Settings/Rules and
   explicit draft discard, and clear the draft after successful creation;
   drafts are not persisted or exported. See
   [Decision 0015](../decisions/0015-validated-game-state-and-reversible-operation.md).
7. Keep the independent classroom origin and TV inspiration visible below
   the home title in both languages, including with a custom title. Help
   credits the initial research without implying endorsement. Ask for
   non-identifying team labels wherever operators enter them (single match
   and tournament setup). Free play starts directly with generic team labels.

## Evidence

Display and browser behaviour are verified on the offline entry point. The
repository declares Node suites for logic and data integrity; the required
provider regression job also runs the [real browser smoke](../../tests/browser/projector-smoke.cjs)
using a SHA-256-pinned Chrome-for-Testing archive, automation of 1600×900
geometry and an isolated offline page. Audio state is observed without speaker
measurement; the teacher checks actual audible volume and distant readability.

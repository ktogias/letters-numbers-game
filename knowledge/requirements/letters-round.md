---
type: Requirement
title: Letters round
description: The choosing team calls vowel or consonant until the board is full (default 9 letters, at least 4 of each); teams write the longest word in the chosen language; eligible dictionary forms count and proper names are optional; the judge may override.
status: draft
generated:
  by: openai/dot
  at: "2026-12-28T20:52:24Z"
x-project-knowledge:
  id: lng.requirement.letters-round
  owners:
    - human:ktogias
  relations:
    - kind: governed-by
      target: /decisions/0003-greek-word-list-from-hunspell.md
    - kind: governed-by
      target: /decisions/0004-child-friendly-default-parameters.md
    - kind: governed-by
      target: /decisions/0008-curated-projector-word-suggestions.md
    - kind: governed-by
      target: /decisions/0009-bilingual-primary-school-game.md
    - kind: governed-by
      target: /decisions/0010-optional-proper-names.md
    - kind: governed-by
      target: /decisions/0012-configurable-classroom-word-filter.md
---

# Letters round

## Required behaviour

1. The choosing team alternates every round. It calls *φωνήεν* or *σύμφωνο*
   for each tile until the configured number of letters (6–10, default 9) is
   drawn.
2. The app refuses a call that would make the minimum number of vowels or
   consonants unreachable (defaults: 4 and 4).
3. Letters come from two finite language-specific bags (vowels, consonants) drawn without
   replacement within a round, including after reload. The code defines each
   letter's tile multiplicity. English version 2 is calibrated to ordinary
   dictionary word types; started legacy English rounds keep version 1. See
   [Decision 0013](../decisions/0013-fair-draw-and-target-feasibility.md).
4. After the thinking time each team's word is checked:
   - only letters in the round’s selected alphabet; for Greek, accents and
     diaeresis are not needed and final sigma equals sigma; both languages
     ignore spaces and hyphens when comparing a spelling with the tiles
     (other punctuation and wrong-alphabet characters remain invalid);
   - each tile used at most as many times as it appears;
   - dictionary forms in any case or number and conjugated verbs are
     eligible. Proper names are excluded by default; enabling their option adds
     eligible names of people, cities, mountains, countries and similar
     proper names including calendar names that fit the draw. Both American
     and British spellings of English ordinary words are eligible. Acronyms
     and abbreviation-only forms are not automatically allowed.
     The judge resolves ambiguous entries and omissions; lists and filters
     are not exhaustive, and homographs can require contextual judgement.
5. The judge can accept a formable word missing from the list or reject a
   listed answer. Before recording scores, each formable unlisted word or
   name-list-only form in ordinary-word mode requires an explicit allowed
   teacher ruling, even when Score and solution is pressed directly. An answer edit clears its provisional ruling, while an
   already checked other team’s ruling remains visible and independent. The judge
   explicitly chooses whether to accept an unlisted answer once or remember
   it for later rounds. Remembered approvals take effect on scoring, separately
   for each language and proper-name policy. A learned approval may explicitly
   be rejected and forgotten on scoring, without affecting the base lists.
   Undo restores only actual learned-approval changes made by the undone round;
   a spelling since included in a bundled list is not re-learned and does not
   prevent other valid changes from being reversed. Old history without that
   metadata is not inferred; malformed records are not applied, and the undo
   confirmation warns when they cannot be verified. Approval in either
   mode never automatically admits an unlisted answer in the other mode.
   A form listed only as a proper name is rejected by default in standard mode;
   the judge may explicitly accept its ordinary meaning for this round only.
   Such contextual rulings are not learned as universally valid spellings.
   A round already started retains both its language and policy when settings
   change. Legacy saves are Greek.
   The optional classroom word filter defaults on, freezes with the draw,
   and prevents known unsuitable normalized forms from scoring. Ambiguous
   flagged forms require an explicit per-round teacher ruling (never learned),
   irrespective of dictionary, proper-name or remembered membership. Disabled
   filtering restores ordinary eligibility; automatic suggestions remain curated
   and exclude flagged forms in either mode. See Decision 0012.
6. Scoring (default "own"): every valid word scores one point per letter;
   using all letters doubles it. The classic alternative scores only the
   longest valid word (ties both score).
7. After scoring, the app shows formable, approved word forms from the
   [projector list](../../data/projector-words-el.js). Familiar words appear
   first, starting with the longest familiar example. Subsequent Greek
   suggestions favour ordinary and thematic words over the explicit
   verb-practice group when no more than one letter shorter, and may use
   the final slot of a full list of at least three for an explained word that
   is longer or no more than one letter shorter than the displaced example.
   English suggestions
   are selected from a separate
   [English list](../../data/projector-words-en.js) for English rounds,
   ordered longest first within each group. The list can be shorter than
   the configured maximum, including empty. Suggestions do not change
   answer eligibility or scoring.

## Evidence

[tests/unit/greek-letters.test.js](../../tests/unit/greek-letters.test.js),
[tests/regression/wordlist.test.js](../../tests/regression/wordlist.test.js),
[tests/regression/projector-reveal.test.js](../../tests/regression/projector-reveal.test.js).

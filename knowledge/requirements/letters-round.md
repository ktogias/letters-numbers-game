---
type: Requirement
title: Letters round
description: The choosing team calls vowel or consonant until the board is full (default 9 letters, at least 4 of each); teams write the longest Greek word; any inflected dictionary form counts, accents ignored, proper nouns rejected; the judge may override.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T22:00:00Z"
x-project-knowledge:
  id: lng.requirement.letters-round
  owners:
    - human:ktogias
  relations:
    - kind: governed-by
      target: /decisions/0003-greek-word-list-from-hunspell.md
    - kind: governed-by
      target: /decisions/0004-child-friendly-default-parameters.md
---

# Letters round

## Required behaviour

1. The choosing team alternates every round. It calls *φωνήεν* or *σύμφωνο*
   for each tile until the configured number of letters (6–10, default 9) is
   drawn.
2. The app refuses a call that would make the minimum number of vowels or
   consonants unreachable (defaults: 4 and 4).
3. Letters come from two finite bags (vowels, consonants) drawn without
   replacement within a round; rare letters are possible but rare.
4. After the thinking time each team's word is checked:
   - only Greek letters, no accents or diaeresis needed, final sigma = sigma;
   - each tile used at most as many times as it appears;
   - the word appears in the word list in any inflected form; proper nouns,
     acronyms and abbreviations are not in the list.
5. The judge can accept a word missing from the list or reject a listed word;
   accepted words stay accepted for the rest of the session.
6. Scoring (default "own"): every valid word scores one point per letter;
   using all letters doubles it. The classic alternative scores only the
   longest valid word (ties both score).
7. After scoring the app shows the longest possible words, never showing a
   vulgar or offensive word as a suggestion.

## Evidence

[tests/unit/greek-letters.test.js](../../tests/unit/greek-letters.test.js),
[tests/regression/wordlist.test.js](../../tests/regression/wordlist.test.js).

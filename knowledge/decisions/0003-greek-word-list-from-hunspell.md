---
type: Decision
title: Greek word list from Hunspell el_GR
description: Words are checked against a normalised list derived from Hunspell el_GR 0.9 (313,699 words of 2–10 letters, no proper nouns or abbreviations), redistributed in its own file under the dictionary's MPL 1.1 / GPL 2.0 / LGPL 2.1 terms.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T22:00:00Z"
x-project-knowledge:
  id: lng.decision.0003-greek-word-list
  owners:
    - human:ktogias
  relations:
    - kind: governs
      target: /requirements/letters-round.md
    - kind: derived-from
      target: /sources/setup-research-report.md
---

# Greek word list from Hunspell el_GR

## Context

The letters round needs a large list of inflected Greek forms that can be
redistributed. No openly licensed official Greek Scrabble list was found. The
el_GR 0.9 dictionary (elspell, 828,806 fully inflected forms) is tri-licensed
MPL 1.1 / GPL 2.0+ / LGPL 2.1+ and available as the `hunspell-el` package.

## Decision

- [tools/build-wordlist.py](../../tools/build-wordlist.py) builds
  [data/words-el.js](../../data/words-el.js): drop entries starting with a
  capital (proper nouns, acronyms) and vowel-less abbreviations, normalise
  (upper case, no accents/diaeresis, final sigma as sigma), keep 2–10 letters.
- The derived list stays a separate file with its notice and change list in
  [data/LICENSE-words-el.txt](../../data/LICENSE-words-el.txt), so the
  application code can carry its own licence.
- Judge decisions override the list for the session.
- Suggestions shown on the projector pass a broad display blocklist; answers
  are still judged against the full list.

## Consequences

- Rare and learned forms are accepted; children's everyday spellings that are
  wrong (ι/η/υ, ο/ω) are rejected, which matches school spelling.
- Common words written with a capital in el_GR (for example Χριστούγεννα) are
  missing; the judge can accept them.
- The full MPL 1.1 text is kept in [data/MPL-1.1.txt](../../data/MPL-1.1.txt).

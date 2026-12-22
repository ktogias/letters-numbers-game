---
type: Decision
title: Greek word list from Hunspell el_GR
description: Words are checked against 313,699 normalised 2–10-letter entries from Hunspell el_GR 0.9. The generator filters capitalised entries and vowel-less forms, and the derived list carries the upstream licence notice.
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
- The judge can reject a listed answer for the round and admit a formable
  unlisted word. An admission takes effect for later rounds when scoring is
  revealed.
- Current projector suggestions use the set of forms described in
  [decision 0008](0008-curated-projector-word-suggestions.md).

The additional English dictionary is generated independently from SCOWL
via the Fedora US English Hunspell dictionary and affix file. See
[the English generator](../../tools/build-wordlist-en.py) and
[its licence notice](../../data/LICENSE-words-en.txt). The builder expands
inflections and filters by lowercase ASCII spelling, length (2–10), and
flagged no-suggestion/taboo stems. The separate proper-name lists do not
change either generated ordinary-word list. Both lexical filters are
heuristics; judges retain responsibility for contextual eligibility.

## Consequences

- Rare and learned forms are accepted; children's everyday spellings that are
  wrong (ι/η/υ, ο/ω) are rejected, which matches school spelling.
- Common words written with a capital in el_GR (for example Χριστούγεννα) are
  missing; the judge can accept them.
- Capitalisation and vowel filtering are heuristics. The judge rules on
  ambiguous names and abbreviations.
- The generated header records the input SHA-256. With that input, the
  generator reproduces the checked-in bytes.
- The full MPL 1.1 text is kept in [data/MPL-1.1.txt](../../data/MPL-1.1.txt).

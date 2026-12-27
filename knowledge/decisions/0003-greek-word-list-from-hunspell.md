---
type: Decision
title: Greek word list from Hunspell el_GR
description: Words are checked against 313,703 normalised 2–10-letter entries from Hunspell el_GR 0.9 and independently curated common loanwords. The generator filters capitalised entries and vowel-less forms, and the derived list carries the upstream licence notice.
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
  Four independently curated, common indeclinable loanwords absent from the source
  (σέλφι, τάμπλετ, λάπτοπ, μπλογκ) are listed explicitly in the generator.
- The derived list stays a separate file with its notice and change list in
  [data/LICENSE-words-el.txt](../../data/LICENSE-words-el.txt), so the
  application code can carry its own licence.
- The judge can reject a listed answer for the round and admit a formable
  unlisted word. Only an explicit accept-and-remember or reject-and-forget ruling changes
  the saved words, when scoring is revealed; round-only and ordinary-sense rulings do not persist.
- Current projector suggestions use the set of forms described in
  [decision 0008](0008-curated-projector-word-suggestions.md).

For the additional English dictionary and language-specific game rules, see
[Decision 0009](0009-bilingual-primary-school-game.md). Optional proper names, including month and festival names, and the isolation
of judge approvals are governed by [Decision 0010](0010-optional-proper-names.md);
neither changes the generated ordinary Greek word list.

## Consequences

- Rare and learned forms are accepted; children's everyday spellings that are
  wrong (ι/η/υ, ο/ω) are rejected, which matches school spelling.
- Calendar proper names removed by the source filter are represented by reviewed
  name examples that fit a 2–10-letter draw (e.g. Ιανουάριος, Πάσχα). The teacher
  may accept a formable omitted name when proper names are enabled. Longer words,
  such as Χριστούγεννα, cannot fit supported draws. Ordinary homographs remain
  eligible in both modes.
- Capitalisation and vowel filtering are heuristics. The judge rules on
  ambiguous names and abbreviations.
- The generated header records the input SHA-256 and includes the notice.
  The generator reads the [compressed original](../../data/source/el_GR.dic.gz)
  by default and verifies the uncompressed bytes before rebuilding.
- The full MPL 1.1 text is kept in [data/MPL-1.1.txt](../../data/MPL-1.1.txt).

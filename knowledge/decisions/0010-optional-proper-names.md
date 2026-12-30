---
type: Decision
title: Optional proper names and isolated judge approvals
description: Keep ordinary-word rules as default and add opt-in proper names with per-language curated lists, independent mode-specific approvals, and explicit fresh adjudication for unlisted words.
status: draft
generated:
  by: openai/dot
  at: "2026-12-28T20:37:22Z"
x-project-knowledge:
  id: lng.decision.0010-optional-proper-names
  owners:
    - human:ktogias
  scope:
    - letters round
    - word eligibility
    - saved state
  relations:
    - kind: governs
      target: /requirements/letters-round.md
    - kind: depends-on
      target: /decisions/0003-greek-word-list-from-hunspell.md
    - kind: depends-on
      target: /decisions/0009-bilingual-primary-school-game.md
---

# Optional proper names and isolated judge approvals

## Context

On 2026-12-22 the owner requested an option to allow proper names, including
people, cities, mountains and countries, in both languages. Existing Greek
ordinary-word rules excluded proper names and let the judge adjudicate
unlisted words. The new rules must preserve the default, fairness within a
round and the teacher's authority. See [PR #1](https://github.com/ktogias/letters-numbers-game/pull/1).
This record is draft; it does not claim human verification of every edge case.

## Decision

- Default the option off, including old started rounds. Enable it explicitly
  before drawing tiles. Preserve it for an active draw, independent of later
  Settings changes and across reload.
- Maintain separate, non-exhaustive [Greek](../../data/proper-names-el.js) and
  [English](../../data/proper-names-en.js) curated name lists. They add eligible
  proper names only in the enabled mode. Ordinary dictionary words remain
  eligible; homographs and omitted names need judge judgement. Do not treat
  mere capitalisation or absence from a dictionary as proof of proper-name
  status. Existing alphabet, tile multiplicity and length scoring rules apply.
  The 2026-12-28 expansion broadens the Greek list with conventional public
  given names and familiar variants, Greek cities, islands and natural features,
  countries, international cities, classical mythology and astronomy. Only
  single-token spellings of 2–10 normalized Greek letters are included; do
  not truncate longer names, derive entries from pupil records, or treat
  the list as complete. Ordinary homographs retain their ordinary eligibility.
  The later name-list review adds a bounded, source-backed set: missing
  single-token English EU country labels of 2–10 letters (Czechia, Estonia,
  Hungary, Ireland, Latvia, Lithuania, Luxembourg, Malta, Slovakia, Slovenia),
  checked against the [EU country profiles](https://european-union.europa.eu/principles-countries-history/eu-countries_en).
  Netherlands has eleven letters and remains omitted; do not truncate it.
  In Greek, retain Μαρσέιγ alongside Μασσαλία, attested by the
  [Greek Ministry of Foreign Affairs](https://www.mfa.gr/france/ellada/ellada-kai-gallia/),
  and Βαλέτα alongside Βαλέττα, attested in the
  [Greek text of the protocol published in 1991](https://eur-lex.europa.eu/legal-content/EL/TXT/PDF/?uri=CELEX%3A21991A0509%2801%29#page=1) and the [Greek Foreign Ministry statement of 5 February 2020](https://www.mfa.gr/missionsabroad/malta/news/delose-upourgou-exoterikon-dendia-meta-to-peras-tes-sunanteses-tou-me-ton-proedro-tes-maltas-george-vella-baletta-phebrouariou-2020.html).
  These are independent eligible spellings, not automatic substitutions or
  proof of equal coverage across languages. Other unlisted names still need
  a teacher ruling; the lists are not exhaustive and no equal-count target
  is imposed. These references substantiate only the new selected entries,
  not all historical entries or claims of current official preferred spelling.
- A judge may accept an otherwise formable unlisted word. Store approvals
  separately by language and by whether names were enabled. An unknown
  word accepted in either mode must never become automatically eligible in
  the other mode. An approval is not proof of proper-name status: expose
  unlisted forms for fresh adjudication in the other mode. A curated name
  absent from the ordinary base dictionary remains rejected by default in
  standard mode. The judge may explicitly accept its ordinary meaning for
  that round, without learning the ambiguous spelling for future rounds.
  This distinguishes contextual judgement from a persistent admission. The
  judge may also choose a round-only admission for any formable unlisted
  answer, or explicitly reject and forget a previously learned spelling.
  A plain rejection is contextual; it does not change the learned list.
  Persist only actual membership changes on scoring and reverse the last
  round’s recorded changes on undo, in its original language and mode.
  Do not retroactively infer older changes from historical scores. If a later
  dictionary build includes a previously learned spelling, preserve the bundled
  eligibility rule and undo the other valid recorded membership changes.
  Validate the entire recorded change set before applying any reversal.
- Curated automatic projector suggestions remain ordinary-word educational
  lists; proper names do not enter those lists through judge approval.
- Persist only the existing local browser game state, not pupil records or
  remotely shared lists. Score historical rounds from their recorded results.

## Alternatives considered

- Always allow names: rejected; changes the established default rules.
- Merge name data and learned approvals into the main dictionary: rejected;
  names approved in one mode or language could silently leak into another.
- Treat every word accepted while names are enabled as a permanently
  classified proper name: rejected; an ordinary word omitted from the source
  dictionary could never be reconsidered. The implementation separates listed
  proper names from mode-specific approvals, addressing the
  [CodeAnt finding](https://github.com/ktogias/letters-numbers-game/pull/1#discussion_r5016076973).
- Require a comprehensive proper-name database or infer from capitalisation:
  rejected; finite tile combinations, normalisation and homographs make those
  unsuitable as sole authorities. Retain the human judge.

## Consequences

The option enriches the vocabulary activity without changing default play.
Known names and unknown manually accepted forms have distinct semantics.
A judge may need to adjudicate an unknown ordinary word again after switching
mode, or an ambiguous name-list spelling whenever it is used in standard mode.
Revisit the policy if teachers need a larger curated geography/name list or
explicit semantic labels retained across rounds.

## Verification

The [unit tests](../../tests/unit/greek-letters.test.js) cover known names,
common-word homographs, tile and alphabet rules, and fresh adjudication.
The [entry-point regressions](../../tests/regression/projector-reveal.test.js)
cover legacy names-off behavior, enabled acceptance, reload, disabled next
round and preserved past scores; the [data tests](../../tests/regression/wordlist-en.test.js)
cover both proper-name lists. The [Greek expansion regression](../../tests/regression/proper-names-el.test.js)
checks the thirteen reported missing names, representative categories,
canonical order, classroom content and unchanged ordinary homographs.
The [bilingual list regression](../../tests/regression/wordlist-en.test.js)
checks the bounded English EU cohort, the attested Greek city variants,
all bundled ordinary homographs and proper-only forms, and tile consumption.
The [packaged Chrome smoke](../../tests/browser/projector-smoke.cjs)
checks IRELAND and ΜΑΣΣΑΛΙΑ in both mode settings, score restoration, and
exclusion from displayed suggestions.
The [classroom regression](../../tests/regression/classroom-words.test.js)
now scans reviewed stems in the union of ordinary and proper-name data for
both languages, and tests both bundled name lists against exact classroom
flags. This is coverage of the existing reviewed stems, not a universal
appropriateness guarantee. The accountable owner still reviews additions.
Historical evidence: fdcd826 passed 71 regression
and 45 fast tests; 3356d0b passed 75 regression and 46 fast tests in the pinned
runtime, plus all [required PR jobs](https://github.com/ktogias/letters-numbers-game/actions/runs/51052637334).
[Independent Claude CLI review of 3356d0b](https://github.com/ktogias/letters-numbers-game/pull/1#issuecomment-7952757024)
identified the contextual-admission and undo gaps. The subsequent revision
adds round-only, duplicate-approval, explicit-forget, undo-after-language-switch
and legacy-metadata regressions. Its pinned local result was 80 regression and
47 fast tests; the exact published candidate and CI are recorded in PR #1.
Passing tests do not alone establish
owner approval or the completeness of a dictionary.

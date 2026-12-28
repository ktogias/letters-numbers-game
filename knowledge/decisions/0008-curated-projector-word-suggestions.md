---
type: Decision
title: Curated projector word suggestions
description: Use an approved vocabulary for automatic suggestions after a letters round, prioritising familiar forms and explaining less familiar ones.
status: draft
generated:
  by: openai/dot
  at: "2026-12-28T20:52:24Z"
x-project-knowledge:
  id: lng.decision.0008-curated-projector-word-suggestions
  owners:
    - human:ktogias
  scope:
    - letters round
    - projector
  relations:
    - kind: governs
      target: /requirements/letters-round.md
    - kind: depends-on
      target: /decisions/0003-greek-word-list-from-hunspell.md
---

# Curated projector word suggestions

## Context

In the playtest, the draw Υ Υ Ρ Ο Ο Ω Δ Φ Π produced five automatic
suggestions headed by ΦΡΟΥΔΟΥ. The list included ΠΟΡΔΟΥ and ΦΟΥΡΟΥ, and
excluded familiar answers such as ΔΩΡΟΥ. The project imports el_GR 0.9 as a
list of accented spellings and removes accents for play. Different source
forms can share a normalised spelling. The display used length and a list
of blocked prefixes, so any other form in the source could appear.

The Greek television rules published in *Ραδιοτηλεόραση* admit nouns,
adjectives and pronouns in any case or number, and verbs in all persons.
They exclude proper names, including people and cities. The game's
dictionary and presenter rulings implement eligibility for player answers.
[Reproduced television rules](https://musiccorner.gr/wp-content/uploads/2017/07/grammata_kai_arithmoi_2017_07_001.jpg)

## Research

- HelexKids measures children's exposure to written Greek by school grade
  and across textbooks. Its corpus retains inflected forms and proper nouns,
  and a substantial share of forms occur only once. The measurements can
  inform future vocabulary review. Suitability for an automatic school
  display requires an editorial judgement for each suggested form.
  [HelexKids study](https://doi.org/10.3758/s13428-015-0698-5)
- HelexKids 2.0 adds linguistic annotation, including noun case and number,
  part of speech and stress. These features help review unusual inflections
  or homographs when expanding the list.
  [HelexKids 2.0 study](https://doi.org/10.3758/s13428-026-03179-7)
- The official Greek explanatory spelling dictionary for grades Δ΄–Στ΄ is a
  reference for school-level meanings. Vocabulary instruction guidance
  recommends defining unfamiliar words in language children already know
  and giving a brief example where it helps.
  [Greek school dictionary](https://ebooks.edu.gr/ebooks/handle/8547/210)
  [Iowa Reading Research Center](https://irrc.education.uiowa.edu/blog/2017/10/attributes-effective-explicit-vocabulary-instruction)

## Decision

- Use the independently written and annotated
  [projector list](../../data/projector-words-el.js) as the sole source of
  automatic suggestions. Each exact spelling must match a playable
  dictionary form and be buildable from the drawn tiles. Keep accents on
  screen so children can read the form.
- Keep the longest familiar example first, with a Greek alphabetical
  tie-breaker. For subsequent Greek suggestions, give an ordinary or
  thematic form precedence over a form in the explicit verb-practice group
  when equally long or one letter shorter. Order the remaining common
  forms by length minus one for practice entries, preferring other entries
  on a tie, then by alphabetical order. Less familiar examples follow
  with a short, original Greek explanation. The final slot of a full list
  with at least three slots may show one explained form when it is at most
  one letter shorter than the displaced familiar form (a longer explanation
  is allowed; the bound limits lost length, not gained length). If familiar entries
  run out, fill the remaining slots with explained forms in length order.
  English retains familiar-first ordering by length within each group.

The English-language extension preserves this principle with its own curated
list; see [Decision 0009](0009-bilingual-primary-school-game.md). The 2026-12-27
revision expands both sets through individually selected classroom-friendly
forms (especially English short words, common inflections and both spelling
variants). The lists intentionally continue to prefer familiar forms over
longest full-dictionary matches and exclude ambiguous classroom-flagged forms.
A deterministic 200-draw regression covers English seven-letter suggestion
availability; the target is no more than 20 empty draws for the fixed seeded
sample, not a guarantee of any suggestion in every possible draw.

The 2026-12-28 expansion responds to the reported Greek coverage gap with
3,980 additional individually selected, familiar school-level forms: everyday
verb paradigms and common inflections, people/home/school/transport, nature
and elementary science, and descriptions/quantities/social vocabulary. It
retains 80 explained forms and did not change player eligibility, bag
frequencies, classroom filtering, or familiar-first ranking at that stage.
The selection was authored by topic and inflection; the pinned dictionary is a spelling and
membership check, not an automatic source of suggestions. The list continues
to exclude proper-name-only and classroom-flagged forms. Every displayed
accented spelling is verified against the pinned source except the four
explicitly curated common loanwords in the dictionary generator. No source
frequency or exhaustive age-suitability claim is made; editorial acceptance
by the accountable owner remains required.

The [Greek sample test](../../tests/regression/greek-projector-coverage.test.js)
uses 400 deterministic legal draws at each supported size 6–10, varying the
vowel/consonant selection where the minima permit it. The six-tile custom
case uses compatible minima of two vowels and two consonants; the grade
presets are unchanged. At the same seed and cap, six-tile mean best length
improves from 3.22 to 3.565 and empty draws from 42/400 to 30/400;
the minimum mean first suggestion is 3.4 and maximum empty count is 36. At prior head
`35cb91b`, mean best suggested lengths were 4.13, 4.645, 4.9925 and 5.5225,
with 17, 5, 3 and 0 empty draws. The proposed expansion improves these to
4.55, 5.1675, 5.5725 and 6.1775, with 9, 3, 2 and 0 empty draws. The first
suggestion lengths (the observable familiar-first list) have minimum mean
thresholds of 4.4, 5.0, 5.4 and 6.0; the test also bounds empty draws. These
fixed-seed samples demonstrate improvement, not a universal guarantee.

The follow-up ranking revision responds to the reported concentration of
inflected verb forms and rarity of explanations in the expanded list. It
marks the existing 1,871-form verb-practice block explicitly in the curated
source; the 5,879 common and 80 explained entries are unchanged. The label
describes the editorial source grouping, not a proven grade frequency or
part-of-speech classifier. The longest familiar example remains identical
to the previous ranking for each draw. Other suggestions may trade one
letter for an ordinary/thematic example or a short explanation, so the
secondary suggestions are not guaranteed to be in strict length order.
A shorter explained form never displaces the longest familiar example,
and a list of one or two slots has no reserved explanatory slot. The
alternative of ranking by unverified corpus frequency or accepting all
dictionary entries was rejected; neither the approved vocabulary nor the
rules for player answers change.

Using the same 400 legal draws per size and cap of five, paired with the
previous policy on the same vocabulary, empty draws remain 30, 9, 3, 2, 0
for sizes 6 through 10; the first suggestion is identical on every draw,
and the longest shown length never decreases. Counts of displayed
verb-practice entries change from 114/207/288/354/448 to
96/127/131/150/139; draws showing an explained form change from
27/12/8/4/1 to 38/62/106/126/135. This is measured diversity of the
authored groups, not proof of child-familiarity. Review the vocabulary
and ranking as an educational editorial decision before acceptance.

## Consequences

- Leave space empty when eligible entries run out. Derive proposals from the
  current list when opening a saved result, so restored matches receive
  later vocabulary corrections.
- Review changes to the list for age suitability, the meaning visible in
  isolation, spelling and the clarity of any explanation. The list is
  editorial and stays bundled with the offline application.

## Verification

[Word-list regression tests](../../tests/regression/wordlist.test.js)
check exact dictionary membership, unique normalised forms and the reported
draw. The [offline reveal regression](../../tests/regression/projector-reveal.test.js)
covers scoring, explanations, an empty result and a saved legacy reveal.

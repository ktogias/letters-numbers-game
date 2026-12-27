---
type: Requirement
title: Event and audience
description: The game supports primary-school vocabulary and numeracy practice, matches and tournaments, with shared-screen or projector operation.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T22:00:00Z"
x-project-knowledge:
  id: lng.requirement.event-and-audience
  owners:
    - human:ktogias
  relations:
    - kind: derived-from
      target: /sources/setup-research-report.md
---

# Event and audience

The game is a reusable educational activity, independent of a particular
school, organiser or event. It supports free practice, matches and knockout
tournaments. The general-purpose classroom and school-event scope was
confirmed on 2026-12-22. Primary grades **Γ΄, Δ΄, Ε΄–Στ΄** (grades 3–6)
have preset settings; educators can adapt the settings to other pupils.

## Required behaviour

1. The activity's duration and format are chosen by the organiser; no fixed
   event schedule is required. The organiser rehearses timing before a live
   competition.
2. In shared-screen play, teams can answer on paper while an adult operates
   one computer. Children need not touch the laptop.
3. Rules and parameters suit the participating pupils and can be adapted
   per session.
4. The display shows the questions, scores, timer, round and winner clearly
   so participants and an optional audience can follow and play along.

## Optional teaching and organisation suggestions

These suggestions draw on the [setup research report](../sources/setup-research-report.md).
They are not application defaults or constraints on the organiser.

- Teams of **4** per desk are one possible arrangement (3 or 5 for odd
  numbers). Team size is chosen by the organiser.
- If using a stage, participation is voluntary; provide an appropriate
  practice session and play-along sheets for others.
- Prefer matches between teams of the **same grade**, using that grade's
  preset. See
  [decision 0006](../decisions/0006-younger-grades-and-mixed-grade-matches.md)
  for what to do when same-grade pairs cannot be formed.

## Optional example: one-hour event

The original 2026-11-26 research considered two desks, a computer and
projector, and an audience. The following time-limited example preserves
that useful scenario, without prescribing a celebration or season.

- Example format: a **relay of two mixed houses** (each class split in
  two); each duel is one round between same-grade teams, points go to the
  house; 6 duels plus a house final (Ε΄+Στ΄) or 9 duels (with Δ΄). In the app:
  free play with the houses as teams, then a standard match for the final.
  Write down both relay totals before starting the final, which opens with
  new scores. Record the final's regulation scores after its last scheduled
  round. If the final is tied, return Home without starting its in-app
  tiebreak. Add only the regulation points to the relay totals on paper;
  the app's final-match winner and any in-app tiebreak point do not count.
  If the combined totals tie, play a separate numbers round before awarding
  the cup. The judge adds one point to the house with the uniquely closest
  valid answer, or repeats the round if there is no such answer.
- Simpler alternative: one standard match per grade (two teams per class).
- Rehearse the running order, leaving time for opening, changes of teams
  and awards. The report proposed five adult roles (presenter, computer
  operator, words judge, numbers judge and stage manager) for this stage
  scenario. Roles can be combined or adapted for a classroom or smaller
  event.

## Open questions

- The report suggested a "familiar word" next to the best word. The current
  independent, curated suggestions implement the familiarity-first goal; see
  [decision 0008](../decisions/0008-curated-projector-word-suggestions.md).
  The remaining proposed follow-ups are a "running order" screen and optional
  music during the thinking time. The existing timer cues are generated tones,
  not recorded music.

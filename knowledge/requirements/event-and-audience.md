---
type: Requirement
title: Event and audience
description: The game supports primary-school classroom play and school events, including a one-hour team tournament, with one laptop and projector.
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

Example event format, based on the 2026-11-26 design research; general-purpose classroom and school-event scope confirmed 2026-12-22:

- An optional school event of about **1 hour** in total.
- Teams can be formed from participating primary grades, with presets for
  **Γ΄, Δ΄, Ε΄–Στ΄** (grades 3–6).
- On stage: **2 school desks**; each team sits around one desk with sheets of
  paper and pencils.
- At the side: a **laptop connected to a projector** showing what is needed:
  questions, scores, timers, round, winner.
- The other pupils and the parents sit in the audience and watch.
- One supported format is **pairs, knockout, up to a final**.

## Required behaviour

1. The organisers choose a running order that fits opening, matches, final
   and awards in 60 minutes. The app supports larger brackets for other
   schedules. The event timetable needs a rehearsal.
2. Teams answer on paper; an operator types the answers. Nothing requires the
   children to touch the laptop.
3. Rules and parameters suit the participating primary grades and can be
   changed per event.
4. The audience can follow every step on the projector and play along.

## Recommendations adopted as defaults (to be confirmed by the owner)

From the [setup research report](../sources/setup-research-report.md):

- No official rule sets a minimum or maximum team size (all TV versions are
  one against one); teams of **4** per desk, 3 or 5 to absorb odd numbers.
- The stage is voluntary, the game is for everyone: a practice lesson in class
  the week before, play-along sheets in the audience.
- Prefer matches between teams of the **same grade**, using that grade's
  preset. See
  [decision 0006](../decisions/0006-younger-grades-and-mixed-grade-matches.md)
  for what to do when same-grade pairs cannot be formed.
- Recommended shape: a **relay of two mixed houses** (each class split in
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
- Fallback: one standard match per grade (two teams of 4 per class).
- At least 5 adults: presenter, computer operator, words judge, numbers judge,
  stage manager.

## Open questions

- The owner and teachers choose between the relay and the per-grade finals.
- The report suggested a "familiar word" next to the best word. The current
  independent, curated suggestions implement the familiarity-first goal; see
  [decision 0008](../decisions/0008-curated-projector-word-suggestions.md).
  The remaining proposed follow-ups are a "running order" screen and optional
  music during the thinking time. The existing timer cues are generated tones,
  not recorded music.

---
type: Requirement
title: Numbers round
description: The choosing team picks 0–4 large numbers. A successful draw shows 4–6 numbers and an exact target reachable within the operation limit. Calculations use + − × ÷ with positive whole intermediate results and each tile at most once.
status: draft
generated:
  by: claude/claude-opus-5-5
  at: "2026-11-26T22:00:00Z"
x-project-knowledge:
  id: lng.requirement.numbers-round
  owners:
    - human:ktogias
  relations:
    - kind: governed-by
      target: /decisions/0004-child-friendly-default-parameters.md
---

# Numbers round

## Required behaviour

1. Pool: small numbers 1–10 (two of each) and large numbers 25, 50, 75, 100.
   The choosing team picks how many large numbers (0–4 maximum, configurable;
   the grade 3 preset limits this to 2). The settings preflight removes proven
   impossible choices; successful preflight is not a guarantee of any specific
   draw. See [Decision 0013](../decisions/0013-fair-draw-and-target-feasibility.md). Six numbers are drawn
   by default, with 4–6 configurable.
2. The target lies in the configured range (default 101–500) and can always be
   reached **exactly** with at most the configured number of operations
   (default 3) and at least one: a **new draw** never chooses a drawn number
   itself as the target. An already saved round with a target equal to one
   of its physically valid drawn tiles may still be restored or imported if
   its other evidence is coherent, including a valid zero-operation solution.
   This explicit compatibility exception does not change new target generation.
   If the retry limit is reached, the presenter sees an error and
   can draw again or change settings.
3. A team's answer may be one expression with parentheses or a list of steps
   (`75 + 25 = 100`, one per line); later steps may reuse earlier results.
   A lone drawn number (`25`, or restated as `25 = 25`) is also a legal answer
   and scores by its distance from the target.
4. Every intermediate result must be a positive whole number; each drawn
   number and each step result is used at most once; a wrong stated result is
   reported with the correct value. Reject overlong or overcomplex input with a
   localized error rather than throwing an unhandled exception. The checker
   bounds source length, statement count, token count and nesting depth.
5. Regular-round points by distance from the target: exact 10, up to 5 away
   7, up to 10 away 5, and 0 otherwise. In own scoring, apply the tiers to
   every valid answer. In classic scoring, apply them only to the closest
   valid answers. The match tiebreak has its own scoring rule.
6. After scoring the app shows a solution with the fewest operations.

## Evidence

[tests/unit/numbers.test.js](../../tests/unit/numbers.test.js),
[tests/regression/numbers-properties.test.js](../../tests/regression/numbers-properties.test.js).

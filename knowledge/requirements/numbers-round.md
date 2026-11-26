---
type: Requirement
title: Numbers round
description: The choosing team picks 0–4 large numbers; six numbers and a target that is always exactly reachable within the configured operations are shown; calculations use + − × ÷ with positive whole intermediate results and each number at most once.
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
   The choosing team picks how many large numbers (0–4); six numbers are drawn.
2. The target lies in the configured range (default 101–500) and can always be
   reached **exactly** with at most the configured number of operations
   (default 3).
3. A team's answer may be one expression with parentheses or a list of steps
   (`75 + 25 = 100`, one per line); later steps may reuse earlier results.
4. Every intermediate result must be a positive whole number; each drawn
   number and each step result is used at most once; a wrong stated result is
   reported with the correct value.
5. Points by distance from the target: exact 10, up to 5 away 7, up to 10 away
   5. Default "own": every valid answer scores; classic: only the closest.
6. After scoring the app shows a solution with the fewest operations.

## Evidence

[tests/unit/numbers.test.js](../../tests/unit/numbers.test.js),
[tests/regression/numbers-properties.test.js](../../tests/regression/numbers-properties.test.js).

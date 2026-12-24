---
type: Decision
title: GitHub repository settings
description: Records the observed GitHub setup and the protection of main. The main ruleset is active as of 2026-12-24. Strict candidate checks compensate for the merge queue that a personal-account repository cannot use.
status: draft
generated:
  by: claude/claude-opus-5-6
  at: "2026-12-24T20:33:00Z"
x-project-knowledge:
  id: lng.decision.0007-github-settings
  owners:
    - human:ktogias
  relations:
    - kind: governs
      target: /project.md
---

# GitHub repository settings

## Context

The owner selected a public GitHub repository under the personal account
`ktogias` and is its accountable maintainer. The inherited policies are
mapped through the [kit checklist](https://github.com/ktogias/gnostoa/blob/39aa4f25bdf46811600d4a0f6f9c0da52b73c542/templates/repository-settings-checklist.md).

## Observed state on 2026-12-01

- `github.com/ktogias/letters-numbers-game` is public and empty. The default
  branch setting is `main`. There is no `main` ref, ruleset, pull request or
  verification run yet. The owner has deferred publication.
- GitHub enables automatic head branch deletion and the Update branch button.
  Auto-merge is disabled. Actions are enabled with full-SHA pinning required,
  read-only default token permissions and pull-request approval disabled.
- `KNOWLEDGE_KIT_IMAGE` and `PROJECT_VERIFICATION_IMAGE` match the two checked-in
  image declarations. The workflow `policy` job checks both on each candidate.
- Read-only evidence was obtained through the repository-scoped GitHub CLI
  configuration in [AGENTS.md](../../AGENTS.md). Queries covered the repository,
  rulesets, Actions permissions, variables, pull requests and runs.

## Observed state on 2026-12-24

- The `main` ruleset is active: no deletion or force push, pull request with
  resolved conversations and zero required approvals, and strict `policy`,
  `fast` and `regression` checks from the GitHub Actions app. It has no
  bypass actors.
- Observed read-only through the repository-scoped GitHub CLI by the agent;
  the owner has not yet verified it. The
  [live ruleset](https://github.com/ktogias/letters-numbers-game/rulesets/30006522)
  and its history on GitHub are authoritative.
- The first [pull request](https://github.com/ktogias/letters-numbers-game/pull/1)
  is open and awaits the owner's disposition.

## Decision

This was the activation plan; the ruleset above now applies it.

- On `main`, activate one ruleset with no bypass actors. Block deletion and
  non-fast-forward updates. Require a pull request and resolved conversations,
  with zero required approvals and dismissal of stale approvals on new commits.
- Require the `policy`, `fast` and `regression` checks from the GitHub Actions
  app with strict up-to-date enforcement. The [workflow](../../.github/workflows/verification.yml)
  publishes separate advisory names on topic branch pushes. The PR workflow
  checks the GitHub-generated test merge commit. Keep Actions token permissions
  read-only and the workflow free of path filters.
- Exercise an intentionally failing candidate and a corrected candidate.
  [Red PR candidate 70cd1e0](https://github.com/ktogias/letters-numbers-game/actions/runs/51605718081)
  on 2026-12-24 had a failed required fast check and skipped regression;
  GitHub reported mergeStateStatus=BLOCKED. No merge was attempted. The
  [corrected candidate 80662a8](https://github.com/ktogias/letters-numbers-game/actions/runs/51651534326)
  passed policy, fast and regression on the same day. This demonstrates the
  gate; it is not evidence for later commits. The pull request carries the
  checks of its current head, which a commit cannot record about itself. Check
  that failure blocks integration and associate the passing checks with the
  latest merge candidate. Record the PR, commit and check URLs with the
  baseline review. [CODEOWNERS](../../.github/CODEOWNERS) identifies the
  maintainer of governed surfaces. Independent approval is optional under
  the inherited policy.

## Provider limitation and compensating controls

- **Candidate-controlled verification.** The app identity and check names
  authenticate the publisher, not the test definition. Where a change affects
  workflows, verifier scripts, runtime pins or policy, green candidate checks
  are not sufficient. Before integrating, the accountable maintainer compares
  the verification changes against trusted main, verifies the intended checks
  using a trusted verification definition outside the candidate's control, and
  records the exact revisions and results. The GitHub ruleset does not enforce
  that additional review.

- **Merge queue.** GitHub supports it on eligible organisation repositories.
  Use strict checks against the current `main` and verify candidate check
  ownership in the PR before merging. Squash and rebase produce a different
  commit ID, so retain the tested candidate ID and its integrated revision
  separately. The workflow keeps the `merge_group` trigger for an organisation
  migration. [GitHub merge queue documentation](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue).
- **Emergency bypass.** The ruleset has no bypass actors. In an emergency only
  the accountable human, as repository administrator, may disable the ruleset
  in the repository settings, after documenting the reason and scope.
  Use the [emergency record](../../.github/emergency-change-record.md), restore
  the ruleset as soon as the incident allows, and complete the follow-up Work
  Item and Change Request. GitHub keeps the ruleset history.

## Consequences

- On the normal path, every change, including agent work, reaches `main` through a passing Change
  Request after the seed exception in [decision 0001](0001-bootstrap-baseline-with-gnostoa.md). Emergency bypasses require the documented follow-up Change Request.
- Recheck these settings after a change of plan, ownership or provider.

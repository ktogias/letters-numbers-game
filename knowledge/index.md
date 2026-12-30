---
okf_version: "0.2"
---

# Letters & Numbers (Γράμματα & Αριθμοί)

Canonical project knowledge for the primary-school letters-and-numbers game. Everything here is `draft` until the accountable owner verifies it.

- [Project](project.md) - What the game is for, who plays it and where.
- [Presenter game application](systems/game-app.md) - The offline browser app shown on the projector.
- Requirements
  - [Event and audience](requirements/event-and-audience.md) - Classroom or school event, recommended grades 3–6, optional one-hour format.
  - [Letters round](requirements/letters-round.md) - Language-specific letters, valid words, optional proper names, scoring.
  - [Numbers round](requirements/numbers-round.md) - Six numbers, exactly reachable target, legal calculations, scoring.
  - [Matches and tournament](requirements/matches-and-tournament.md) - Match formats, knockout bracket, tiebreak.
  - [Projector display and operation](requirements/projector-display.md) - What the audience sees and how the operator drives it.
- Decisions
  - [0001 Bootstrap the baseline with gnostoa](decisions/0001-bootstrap-baseline-with-gnostoa.md)
  - [0002 Offline static browser application](decisions/0002-offline-static-browser-application.md)
  - [0003 Greek word list from Hunspell el_GR](decisions/0003-greek-word-list-from-hunspell.md)
  - [0004 Child-friendly default parameters](decisions/0004-child-friendly-default-parameters.md)
  - [0005 Pinned runtimes and verification route](decisions/0005-pinned-runtimes-and-verification-route.md)
  - [0006 Younger grades and mixed-grade matches](decisions/0006-younger-grades-and-mixed-grade-matches.md)
  - [0007 GitHub repository settings](decisions/0007-github-repository-settings.md)
  - [0008 Curated projector word suggestions](decisions/0008-curated-projector-word-suggestions.md)
  - [0009 Bilingual game and primary-school documentation](decisions/0009-bilingual-primary-school-game.md)
  - [0010 Optional proper names and isolated judge approvals](decisions/0010-optional-proper-names.md)
  - [0011 MIT licence for original application code](decisions/0011-application-code-license.md)
  - [0012 Configurable classroom word suitability filter](decisions/0012-configurable-classroom-word-filter.md)
  - [0013 Fair drawing and child-appropriate target options](decisions/0013-fair-draw-and-target-feasibility.md)
  - [0014 Reliable offline operation and classroom distribution](decisions/0014-offline-operation-and-classroom-distribution.md)
  - [0015 Validated game state and reversible operator workflow](decisions/0015-validated-game-state-and-reversible-operation.md)
- Sources
  - [Greek Wikipedia article](sources/wikipedia-grammata-kai-arithmoi.md) - Starting point; a stub with no rules.
  - [Setup research report](sources/setup-research-report.md) - Deep research on rules, ages, event design and Greek word games.

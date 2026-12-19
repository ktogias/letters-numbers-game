---
okf_version: "0.2"
---

# Γράμματα & Αριθμοί: γράμματα και αριθμοί για τη σχολική γιορτή

Canonical project knowledge for the letters-and-numbers game of the Parents'
Association. Everything here is `draft` until the accountable owner verifies it.

- [Project](project.md) - What the game is for, who plays it and where.
- [Presenter game application](systems/game-app.md) - The offline browser app shown on the projector.
- Requirements
  - [Event and audience](requirements/event-and-audience.md) - Christmas fair, 1 hour, grades Ε΄–Στ΄ (Γ΄–Δ΄ welcome), two desks on stage.
  - [Letters round](requirements/letters-round.md) - Drawing letters, valid words, scoring.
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
- Sources
  - [Greek Wikipedia article](sources/wikipedia-grammata-kai-arithmoi.md) - Starting point; a stub with no rules.
  - [Setup research report](sources/setup-research-report.md) - Deep research on rules, ages, event design and Greek word games.

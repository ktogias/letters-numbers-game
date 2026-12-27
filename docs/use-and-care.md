# Conditions of use, privacy and accessibility

English | [Ελληνικά](use-and-care.el.md)

This guide is for adults who organise the offline classroom or school-event
game, not a consent form for pupils. For the rules, setup and notices see the
[README](../README.md) and [classroom guide](classroom.md).

## Use and distribution

- Letters & Numbers (Γράμματα & Αριθμοί) is an independent classroom game
  inspired by TV game shows about words and numbers. It is not an official edition
  of any show. Keep that clarification alongside the title when
  announcing an event, including when using a custom title. Do not imply
  sponsorship or endorsement. The familiar descriptive titles and historical
  references do not establish trademark clearance or permission to use a
  third party's media.
- The [MIT licence](../LICENSE) applies to original application code and
  associated application documentation. Third-party dictionaries and their
  source materials have separate
  [Greek](../data/LICENSE-words-el.txt) and
  [English](../data/LICENSE-words-en.txt) terms. The Gnostoa template
  attribution and terms remain in the [NOTICE](../NOTICE) and
  [Apache licence](../LICENSES/Apache-2.0.txt). Keep notices, sources and
  generators when sharing copies, and assess third-party rights separately.
  The licence notices, rather than this classroom guidance, govern the
  licensed materials. The software is provided as is under those terms.
- An adult operates the application and verifies the settings, answers and
  results. The dictionary and filter assist judgement; they cannot establish
  educational suitability or linguistic correctness in every case. The
  teacher decides whether to accept a disputed answer under the agreed
  rules. Rehearse with disposable data and keep a paper tally as backup.
- Share the reviewed classroom ZIP, not the development repository or a
  folder copied from a live event. The ZIP is intended to include application
  files, guides, required source materials and licence notices, not Git
  history, research notes, development-only files or saved games. The public
  repository's historical research and revision history need separate owner
  review before wider distribution; leaving them out of the ZIP does not
  remove them from the repository.

## Privacy and handling saved games

- Open the extracted `index.html` on a trusted machine. The offline
  application requires no account, login, telemetry or network requests to
  play. Its own code does not upload answers or scores. External links in
  the documentation are optional: following them opens third-party sites.
  If serving the application over HTTP rather than opening a local file,
  the hosting service, browser or operating system may have separate logs
  and data handling. This guide describes the app, not those services.
- When the browser supports local storage, it retains game settings and
  titles, team labels, drawn tiles, entered answers, scores, tournament
  progress, teacher-approved words and associated saved or recovery data.
  Recovery copies can outlive a restarted game. The files distributed in
  the school ZIP do not contain this browser state. Browser storage is
  neither account-based synchronisation nor an encrypted private archive.
  Other users of the same browser profile/device, and anyone receiving a
  saved-game or exported recovery file, may be able to read it.
- Enter only information needed to play: distinctive non-identifying team
  labels (for example Sun and Sea), not pupil names, grades linked to names,
  contacts or attendance lists. If pupils write a name as a word-game
  answer, prefer fictional or non-identifying examples. Screen answers and
  custom titles before displaying them; blank the projector while entering
  sensitive or disputed text. The application cannot guarantee that a
  partial spelling or all unsuitable words are hidden. Keep screenshots,
  photos and paper results private unless the school has separately resolved
  whether and how to share them.
- Use one browser tab and preferably a dedicated local browser profile.
  Record scores before reloading if a storage warning appears. Browser
  storage can be disabled or cleared, and local-file storage can vary with
  browser, profile and file location. Test restoration on the actual device.
  Do not assume a restart, moving the application, closing a tab or opening
  another copy deletes earlier data.
- Under **Saves and backups** on Home, choose **Export current
  game** to download the current in-memory game, which may contain edits
  not yet saved. **Import JSON** reads a compatible game file locally;
  validate the contents before importing. Importing a valid game asks for
  confirmation, backs up the old raw save if present, and restores the
  imported game. With a valid save, **Single match** or **New tournament**
  replaces existing match/tournament progress after confirmation, without
  an automatic backup. **Free play** replaces an active match after
  confirmation but preserves an existing tournament bracket. Export first
  if you need the old game. If the existing save is rejected, ordinary play
  will not overwrite it: download the original and choose **Start a new save**
  (with confirmation and a verified local backup). If an import or backup
  fails, do not assume replacement succeeded. A detected stale tab cannot
  replace newer data; export its
  current progress if needed, then reload before importing.
- The organiser should decide what to retain and for how long, in line with
  applicable school policies. When data are no longer needed, remove the
  game's saved state **and recovery copies**, using the application's
  **Delete game data** control (with confirmation) or deleting
  only the dedicated game browser profile. Close the other game tabs first. Separately remove any
  downloaded JSON files, exported copies, backups and paper records that
  contain personal information. Game deletion cannot remove files elsewhere,
  browser history, photographs or external backups. Never upload identifiable
  saved games, screenshots or pupil data to the public issue tracker.

## Accessibility and inclusive play

The design aims to be legible from a classroom projector: large text,
contrasting colours, textual score/verdict indicators, a visible timer,
on-screen controls and keyboard shortcuts. Audio is optional. These design
choices are not a claim of accessibility-standard conformance; the app has
not undergone a comprehensive accessibility audit across devices, browsers
or assistive technologies.

Before an event, the adult organiser should:

- Rehearse on the actual projector at a comfortable contrast, zoom and size,
  including the longest team labels, Greek and English, the countdown and
  low-width displays. If necessary use a larger screen, shorter labels or a
  different seating arrangement.
- Check keyboard navigation without a mouse, visible focus, the controls
  required to score and advance a round, and the settings/help screens.
  Keyboard shortcuts work outside answer fields; the [README](../README.md)
  lists them. Verify spoken instructions and announcements with pupils and
  the screen reader or other assistive technology actually in use.
- Do not rely on sound or colour alone for the countdown or result. Read the
  tiles, remaining time and scores aloud as appropriate, allow pupils to
  use paper or other suitable materials, and agree accessible rules and
  time limits before a competitive round.
- Let pupils choose whether to participate publicly. Offer an equivalent
  non-stage or non-timed activity when the projected game does not meet a
  pupil's needs. Stop if the presentation is uncomfortable or unsuitable.

Report accessibility or other technical problems to the maintainer using a
non-identifying description of the device, browser, settings and steps to
reproduce; use fabricated answers and team labels in any example.

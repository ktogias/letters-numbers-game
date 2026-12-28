# Letters & Numbers (Γράμματα & Αριθμοί)

English | [Ελληνικά](README.el.md)

An offline **letters and numbers** team game for primary-school children,
for classroom practice or school events. An adult operates one computer
connected to a projector. The screen shows letters, numbers, the target,
timer, scores, bracket and winner. Children work together on paper.

An independent classroom game inspired by TV game shows about words and
numbers. It is not an official edition of any show. The title implies no
affiliation or endorsement.

The first design grew out of planning an educational activity for a
primary-school Christmas celebration. The game is now intended for regular
classroom practice and events of any kind, regardless of school or organiser.

## Getting started

1. If you have the school ZIP, extract it to a new folder. If you downloaded
   the source instead, extract the repository archive or use your checkout
   directly. Keep the files together. No build is required.
2. Open `index.html` in Chrome, Firefox or Edge. No install or internet required.
3. Choose Full screen on the projector.

The browser saves the bracket, score, settings and current round if local
storage is available. Reloading retains the original countdown deadline. If the
browser blocks audio after reload, use **Enable sound**; the visual timer never
pauses and missed cues are not replayed.
Use one browser tab: an older tab stops saving when it detects a newer saved
snapshot and must be reloaded. If a save fails, write down the scores. An invalid
stored game is preserved, rather than silently replaced. Download the original
save if needed; **Start a new save** requires confirmation and first creates and
verifies a separate local backup. If that backup cannot be written, the original
save is not overwritten. If a changed device clock makes a running deadline
implausible, the coherent draw and scores are recovered without starting a
timer. Correct the clock and reload, or confirm **Recover interrupted round**
(with backup) before explicitly restarting the timing.

See the [conditions of use, privacy and accessibility guide](docs/use-and-care.md)
for local data, responsible distribution and accessible classroom operation.

## How to play

The numbers below are the defaults. Grade presets change the tiles, times and
targets. With classic scoring only the best answer scores (both, if tied).

- **Letters:** the choosing team requests a vowel or a consonant until nine
  tiles are drawn (at least four of each by default). In 60 seconds each team
  writes its longest word in the chosen language. Dictionary inflections
  count; accents are unnecessary in Greek. Proper names are excluded by
  default. Each valid letter earns one point; using all the tiles doubles the
  score. After scoring, suggested words are shown in the round's language,
  starting with the longest familiar example. Greek suggestions then favour
  everyday and thematic examples over verb-practice forms of comparable
  length, and may include an explained word no more than one letter shorter
  than the last replaced familiar example (longer words are welcome). This
  does not change scoring.
- **Numbers:** choose up to four large numbers (25, 50, 75, 100; the
  grade 3 preset limits this to two, configurable in Settings); the rest are small
  (1–10). In 90 seconds, reach the target using + − × ÷. Use each drawn
  number at most once and keep intermediate results positive integers.
  The target is never one of the drawn numbers. Exact answer: 10 points; within five: 7; within ten: 5. Displayed targets
  have at least one exact solution. The app hides choices proven impossible
  for the selected target limits; a draw may still need retrying.
- **Tiebreak:** play another numbers round; the team with the uniquely closest
  valid answer wins one point. If there is no such answer, repeat the round.
- Match formats: short (L–N), standard (L–L–N), final (L–L–N–L–L–N), and
  free play. The first chooser is drawn once and then alternates. Knockout
  tournaments support 2–16 teams; the default bracket uses a random draw
  for positions and byes, or select entered order for agreed pairings. Short
  team names are easiest to read on the bracket. If a wrong result
  reached the bracket, press **⇄** beside the losing team to make it the
  winner; later results that depended on the match are cleared after
  confirmation.

### Language and names

Open **Settings (Ρυθμίσεις)**, choose **Greek (Ελληνικά)** or **English**
under Language (Γλώσσα), then press **Save (Αποθήκευση)**. The interface
changes when the settings are saved; the selected alphabet, dictionary and
suggested words apply to new letter rounds. You can also allow proper
names, such as people, cities, countries and mountains. The supplemental name
list is not exhaustive: the judge can confirm eligible unlisted names when
this option is enabled. Word-list filtering is heuristic; identical spellings
used as both common words and proper names need human judgement. If a form
found only in the name list is used as an ordinary word, the judge may accept
it as an ordinary word for that round, without learning it for later rounds.
All answers, including names, must respect the drawn tiles. Spaces and the
ASCII hyphen (`-`) are ignored in both languages and do not consume tiles;
other punctuation is invalid. English uses unaccented A–Z letters. Both US
and British spellings are accepted (the game combines the standard en_US
and traditional en_GB-ise lists; neither is preferred). Known abbreviation-
only forms are excluded from automatic acceptance; ordinary words such as
“psst” remain. The teacher decides omissions and ambiguous spellings.
Calendar names, such as January and Easter, are eligible in proper-name mode
if they fit the draw; the ordinary meaning of a homograph remains eligible.

For a formable word absent from the lists, the judge must explicitly choose **Accept
this round only**, **Accept and remember**, or **Reject** before scoring. A
name-list-only form in ordinary-word mode also requires an explicit ruling. Only **Accept and remember**
adds an approval to the saved list when the round is scored. Round-only and
ordinary-sense approvals are never added to it. Remembered approvals are
separate by language and name mode: neither mode inherits the other's
approvals. **Reject** affects only the current answer. For an entry
remembered in the current language and name mode, **Reject and forget**
also removes that approval when the round is scored.

The **Classroom word filter** is enabled by default in Settings. Known unsuitable
forms cannot score while enabled; an ambiguous flagged spelling needs the
teacher to explicitly accept a valid, classroom-appropriate meaning or reject
it before scoring. A contextual acceptance is never remembered. Disable the
filter to use ordinary dictionary adjudication; changing it affects only
rounds not yet drawn. Automatic suggestions remain curated in either mode.
This is a non-exhaustive exact-form filter, not a guarantee of safe language.
Screen paper answers before typing into the shared projected editor.

The result screen is a preview until you confirm finalization. You can always
use **Back to match**. **Correct round** reopens the just-scored round with
the same draw and answers if its recorded evidence can be safely reversed.
**Undo round** instead starts the round again. Both reverse that round’s
recorded changes to remembered approvals and its points, not independent
manual score adjustments. A carried deduction below zero remains visible
and offsets subsequent points or +1 corrections; the displayed score never
falls below zero. Before a tiebreak, offset carried deductions with +1 or
use **Cancel carried deductions** and confirm the amounts. If the scores
are no longer tied during the tiebreak, adjust them back to a tie before
scoring. Where learning changes cannot be verified, undo does not guess them.

When setting up teams, use **Settings** or **Rules** without losing the
unsubmitted team names, head starts and format choices. Going Home and
returning to that setup retains its temporary draft. **Reset form** (with confirmation),
successful creation or page reload clears the draft; unsubmitted values
are not part of an exported game.

Saving settings does not change the language or word rules once the first
letter tile is drawn or numbers are selected. An empty round uses the new settings. Settings also control the number of tiles, countdowns, target range,
difficulty, scoring and title. Presets cover grades 3, 4, 5–6, final and practice.

Prefer matches between teams of the same grade, using their grade's preset.
For mixed-grade matches, organisers can give younger teams a head start (initial
points) in the match or tournament settings. See the [classroom guide](docs/classroom.md)
for rehearsal, team organisation and scoring. Research notes belong to the development repository.

### Operator shortcuts

| Key | Action |
|---|---|
| `F` / `S` | vowel / consonant |
| `0`–`4` (main keyboard or numpad with Num Lock) | number of large numbers, within the available choices |
| `Space` | start the timer |
| `Enter` | score and reveal / next round in fixed-format matches; choose the next type in free play. Works when no input field has focus: click outside the field or use the on-screen button |

In Greek word fields a Latin keyboard is mapped to Greek letters (A→Α, F→Φ,
V→Ω…). Q has no Greek-letter equivalent and remains invalid in Greek word fields. Use Latin letters in English mode or select the on-screen tiles. Hold-to-repeat does not repeat game shortcuts; normal typing in text fields still works.


Dictionaries load locally on demand when a letters round needs its language; a numbers-only session loads neither. If a data file is unavailable, the letters round offers Retry and cannot score against an empty dictionary. Keep the extracted folder intact.

<!-- repository-only -->
## For maintainers

- Historical background: the initial design research began with the
  [Greek Wikipedia entry](https://el.wikipedia.org/w/index.php?oldid=10875888)
  on the ERT show *Γράμματα και αριθμοί*, then drew on recollections on
  Retromaniax and comparison with other television game shows. Recollections
  may differ on historical details. See the [archived research and provenance](knowledge/sources/setup-research-report.md).
  The initial scenario is not a requirement of the reusable game; the sources
  are not evidence of endorsement, sponsorship or permission to use a name
  or format.
- Run `python3 tools/build-school-package.py school.zip` from a reviewed
  checkout. Share only the resulting ZIP with schools. Test packaging with
  `python3 tests/school-package.py`.
- Code: `src/` (classic scripts; no build). Greek dictionary `data/words-el.js`
  is generated by `tools/build-wordlist.py`; English dictionary `data/words-en.js` is generated by
  `tools/build-wordlist-en.py`. Separate projector and optional name lists
  are bundled locally in `data/`.
- Greek projector suggestions: [curated entries and explanations](data/projector-words-el.js).
- Verification: `./ci/verify fast` and `./ci/verify regression` (Docker required).
  `./ci/browser-smoke` runs the real offline entry point with the pinned
  Chrome-for-Testing archive; it is required in the central regression job.
  It uses Node 22, GNU timeout, curl and unzip on Linux; an existing matching
  browser may be supplied via `LNG_CHROME_BIN`.
- For Gnostoa checks in a fresh clone initialise the toolkit with
  `git submodule update --init`. Optional Git hooks use
  `git config --local core.hooksPath .githooks` and require the locally available
  project image and GNU `timeout`.
- The [canonical project knowledge](knowledge/index.md) contains requirements,
  decisions and sources and is validated using [gnostoa](https://github.com/ktogias/gnostoa)
  (`.knowledge-kit`, v0.2.0). See [AGENTS.md](AGENTS.md) for change workflow.

## Development approach

The original application code was generated entirely by AI coding agents
(Claude and Codex), without manual code writing, under human direction.
Development included automated testing and iterative reviews by multiple AI
code-review tools.
<!-- /repository-only -->

## Licences and sources

- The [MIT licence](LICENSE) covers the original application code and
  documentation, including the project's original selection, arrangement
  and explanations in the projector lists, name lists and classroom filter.
- The Greek el_GR 0.9 dictionary and derived word list are distributed under
  [MPL 1.1](data/MPL-1.1.txt), with GPL 2.0 or later and LGPL 2.1 or later
  available as alternatives. See the [notice and changes](data/LICENSE-words-el.txt).
- The English dictionary derives from SCOWL en_US and en_GB-ise 2026.02.25. Retain the
  [complete notices and terms](data/LICENSE-words-en.txt).
- The development repository includes [NOTICE](NOTICE) and
  [Apache 2.0](LICENSES/Apache-2.0.txt) for adapted Gnostoa templates.
  The submodule retains its own licence. MIT grants no rights in third-party
  materials, marks or television productions.

Keep notices, licences, sources in `data/source/` and generators together
when sharing copies. To rebuild the lists, run `python3 tools/build-wordlist.py`
and `python3 tools/build-wordlist-en.py` from the root directory. The second
command requires Hunspell 1.7.6. Only a browser is needed to play.

## Acknowledgements

Thanks to the parents and teachers who first brought this game to their
school celebrations, kept the tradition alive over the years, and inspired
the creation of this new version.

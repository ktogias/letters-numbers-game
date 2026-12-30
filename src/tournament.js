/*
 * Matches between two teams and a single-elimination bracket.
 * All functions are pure: they return new state objects, which keeps the
 * state easy to save in localStorage and to test.
 */
(function (root, factory) {
  const isNode = typeof module === "object" && module.exports;
  const random = isNode ? require("./random.js") : root.LNG.random;
  const api = factory(random);
  if (isNode) {
    module.exports = api;
  } else {
    root.LNG = root.LNG || {};
    root.LNG.tournament = api;
  }
})(typeof self !== "undefined" ? self : this, function (random) {
  "use strict";

  const LETTERS = "letters";
  const NUMBERS = "numbers";
  const BYE = "BYE";
  const MAX_TEAMS = 16;

  const FORMATS = Object.freeze({
    short: Object.freeze({ id: "short", label: "Σύντομο", rounds: Object.freeze([LETTERS, NUMBERS]) }),
    standard: Object.freeze({
      id: "standard",
      label: "Κανονικό",
      rounds: Object.freeze([LETTERS, LETTERS, NUMBERS]),
    }),
    final: Object.freeze({
      id: "final",
      label: "Τελικός",
      rounds: Object.freeze([LETTERS, LETTERS, NUMBERS, LETTERS, LETTERS, NUMBERS]),
    }),
    /** Open-ended play: the presenter picks each round; nobody wins. */
    free: Object.freeze({ id: "free", label: "Ελεύθερο", rounds: Object.freeze([]) }),
  });

  function isOpenEnded(match) {
    return match.format === "free";
  }

  // An array such as ["free"] would pass a property lookup via coercion
  // but fail the strict comparisons that govern winners and tiebreaks.
  function isMatchFormat(id) {
    return typeof id === "string" && Object.hasOwn(FORMATS, id);
  }

  function isBracketFormat(id) {
    return isMatchFormat(id) && id !== "free";
  }

  function formatById(id) {
    return isMatchFormat(id) ? FORMATS[id] : FORMATS.standard;
  }

  // ---------------------------------------------------------------------
  // Match
  // ---------------------------------------------------------------------

  /**
   * @param {string[]} teamNames two team names
   * @param {string} formatId match format
   * @param {number[]} [headStart] starting points per team ("αβάντζ"), used
   *   when a younger grade has to play an older one
   * @param {Function} [rng] explicit random draw of first chooser; when omitted,
   *   retain the historical deterministic order for fixtures and callers.
   */
  function createMatch(teamNames, formatId, headStart, rng) {
    const format = formatById(formatId);
    const start = [0, 1].map((i) => Math.max(0, Math.round(Number((headStart || [])[i]) || 0)));
    return {
      teams: [teamNames[0], teamNames[1]],
      format: format.id,
      rounds: format.rounds.slice(),
      headStart: start,
      scores: start.slice(),
      adjustments: [0, 0],
      history: [],
      firstChooser: rng ? random.integer(rng, 0, 1) : 0,
    };
  }

  /** Index of the round being played (may exceed rounds.length in tiebreaks). */
  function currentRoundIndex(match) {
    return match.history.length;
  }

  function isTiebreak(match) {
    return !isOpenEnded(match) && match.history.length >= match.rounds.length;
  }

  /** Type of the next round to play, or null when the match is decided. */
  function nextRoundType(match) {
    if (isOpenEnded(match)) return null; // presenter chooses
    if (winnerOf(match) !== null) return null;
    if (!isTiebreak(match)) return match.rounds[match.history.length];
    return NUMBERS; // tiebreak: one more numbers round, closest wins
  }

  /** The team that picks letters / large numbers this round (alternates). */
  function chooserOf(match, recorded = false) {
    const roundIndex = Math.max(0, match.history.length - Number(recorded));
    return ((match.firstChooser === 1 ? 1 : 0) + roundIndex) % 2;
  }

  function checkedScoreAdd(a, b) {
    const total = a + b;
    if (![a, b, total].every(Number.isSafeInteger)) throw new RangeError("Score exceeds safe integer range");
    return total;
  }

  // Match scores are a presentation of head starts, awarded round points and
  // signed manual adjustments. The signed total is retained when undoing a
  // round temporarily takes it below zero; the displayed score floors at zero.
  // Thus rescoring an unchanged draw cannot silently lose a manual deduction.
  function scoreLedger(match, history = match.history, adjustments = match.adjustments ?? [0, 0]) {
    const base = (match.headStart ?? [0, 0]).slice();
    for (const entry of history) {
      for (let team = 0; team < 2; team++) base[team] = checkedScoreAdd(base[team], entry.points[team]);
    }
    const raw = base.map((score, i) => checkedScoreAdd(score, adjustments[i]));
    return {
      adjustments: adjustments.slice(),
      raw,
      scores: raw.map((score) => Math.max(0, score)),
      carried: raw.map((score) => Math.max(0, -score)),
    };
  }

  function carriedDeductions(match) {
    return scoreLedger(match).carried;
  }

  /** Explicitly cancel carried deductions without changing displayed scores.
   * This is a separate manual correction, never an implicit undo operation. */
  function reconcileDeductions(match) {
    const ledger = scoreLedger(match);
    if (!ledger.carried.some(Boolean)) return match;
    const adjustments = ledger.adjustments.map((value, i) => checkedScoreAdd(value, ledger.carried[i]));
    return withScoreLedger(match, match.history, adjustments);
  }

  function withScoreLedger(match, history, adjustments) {
    const ledger = scoreLedger(match, history, adjustments);
    return Object.assign({}, match, { history, scores: ledger.scores, adjustments: ledger.adjustments });
  }

  function recordRound(match, entry) {
    const points = [entry.points[0] || 0, entry.points[1] || 0];
    const history = match.history.concat([Object.assign({}, entry, { points })]);
    return withScoreLedger(match, history);
  }

  /** Remove the last recorded award, retaining all separately recorded corrections. */
  function undoRound(match) {
    if (match.history.length === 0) return match;
    return withScoreLedger(match, match.history.slice(0, -1));
  }

  /** Manual score correction. A deduction cannot create new debt at zero;
   * an increment first offsets any deduction carried from an undone award. */
  function adjustScore(match, team, delta) {
    if (![0, 1].includes(team) || !Number.isSafeInteger(delta)) return match;
    const ledger = scoreLedger(match);
    const change = delta < 0 ? Math.max(delta, -ledger.scores[team]) : delta;
    if (!change) return match;
    const adjustments = ledger.adjustments;
    adjustments[team] = checkedScoreAdd(adjustments[team], change);
    return withScoreLedger(match, match.history, adjustments);
  }

  /** 0 or 1 when the match is decided, otherwise null. */
  function winnerOf(match) {
    if (isOpenEnded(match)) return null;
    if (match.history.length < match.rounds.length) return null;
    if (match.scores[0] === match.scores[1]) return null;
    return match.scores[0] > match.scores[1] ? 0 : 1;
  }

  // ---------------------------------------------------------------------
  // Bracket
  // ---------------------------------------------------------------------

  function nextPowerOfTwo(n) {
    let size = 1;
    while (size < n) size *= 2;
    return size;
  }

  /**
   * Single-elimination bracket. With an explicit RNG, draw a uniform permutation
   * of team IDs once (names/head starts keep their stable IDs); otherwise keep
   * the presenter-specified order. Spread byes so that a bye recipient meets a
   * first-round winner when possible.
   */
  function createBracket(teamNames, options) {
    const kept = teamNames
      .map((n, i) => ({ name: String(n).trim(), i }))
      .filter((t) => t.name);
    const names = kept.map((t) => t.name);
    if (names.length < 2) throw new Error("Χρειάζονται τουλάχιστον 2 ομάδες.");
    if (names.length > MAX_TEAMS) throw new Error(`Το πολύ ${MAX_TEAMS} ομάδες.`);
    const opts = Object.assign({ matchFormat: "standard", finalFormat: "final" }, options);
    for (const id of [opts.matchFormat, opts.finalFormat]) {
      // Free play never has a winner, so its bracket could not advance.
      if (!isBracketFormat(id)) throw new Error("Μη έγκυρη μορφή αγώνα τουρνουά.");
    }
    const headStarts = kept.map((t) => Math.max(0, Math.round(Number((opts.headStarts || [])[t.i]) || 0)));
    const size = nextPowerOfTwo(names.length);
    const byes = size - names.length;
    const entryOrder = names.map((_, i) => i);
    const indexes = opts.rng ? random.shuffle(opts.rng, entryOrder) : entryOrder;
    const byeTeams = indexes.slice(0, byes);
    const playing = indexes.slice(byes);
    const firstRound = [];
    while (byeTeams.length || playing.length) {
      if (byeTeams.length) firstRound.push([byeTeams.shift(), BYE]);
      if (playing.length) firstRound.push([playing.shift(), playing.shift()]);
    }
    const rounds = [firstRound.map((slots) => ({ slots, winner: null }))];
    for (let count = firstRound.length / 2; count >= 1; count /= 2) {
      const matches = [];
      for (let i = 0; i < count; i += 1) matches.push({ slots: [null, null], winner: null });
      rounds.push(matches);
    }
    let bracket = {
      teams: names,
      headStarts,
      matchFormat: opts.matchFormat,
      finalFormat: opts.finalFormat,
      rounds,
    };
    // Resolve byes.
    firstRound.forEach((slots, m) => {
      if (slots[1] === BYE) bracket = setWinner(bracket, 0, m, slots[0]);
    });
    return bracket;
  }

  function cloneRounds(rounds) {
    return rounds.map((round) => round.map((m) => ({ slots: m.slots.slice(), winner: m.winner })));
  }

  /** Record the winner (a team index) of match m in round r and advance it. */
  function setWinner(bracket, r, m, team) {
    const rounds = cloneRounds(bracket.rounds);
    const match = rounds[r][m];
    if (match.winner !== null) throw new Error("Το ματς έχει ήδη νικητή. Χρησιμοποιήστε τη διόρθωση.");
    if (match.slots.indexOf(team) < 0) throw new Error("Η ομάδα δεν παίζει σε αυτό το ματς.");
    match.winner = team;
    if (r + 1 < rounds.length) {
      const next = rounds[r + 1][Math.floor(m / 2)];
      next.slots[m % 2] = team;
      next.winner = null;
    }
    return Object.assign({}, bracket, { rounds });
  }

  /** Decided later matches whose teams depend on the winner of match m in round r. */
  function dependentResults(bracket, r, m) {
    const list = [];
    for (let round = r + 1, match = m >> 1; round < bracket.rounds.length; round += 1, match >>= 1) {
      if (bracket.rounds[round][match].winner === null) break;
      list.push({ round, match });
    }
    return list;
  }

  /**
   * Give a played match to its other team (operator correction). Every later
   * result that depended on the old winner is cleared and must be replayed.
   */
  function correctWinner(bracket, r, m) {
    const { slots, winner } = bracket.rounds[r][m];
    if (winner === null || !slots.every((slot) => typeof slot === "number")) {
      throw new Error("Μόνο ένα ματς που έχει παιχτεί μπορεί να διορθωθεί.");
    }
    const dependent = dependentResults(bracket, r, m);
    const rounds = cloneRounds(bracket.rounds);
    rounds[r][m].winner = null;
    for (const later of dependent) {
      rounds[later.round][later.match].winner = null;
      if (later.round + 1 < rounds.length) rounds[later.round + 1][later.match >> 1].slots[later.match % 2] = null;
    }
    return setWinner(Object.assign({}, bracket, { rounds }), r, m, slots[0] === winner ? slots[1] : slots[0]);
  }

  /** Matches that have two teams and no winner yet, in playing order. */
  function playableMatches(bracket) {
    const list = [];
    bracket.rounds.forEach((round, r) => {
      round.forEach((match, m) => {
        const [a, b] = match.slots;
        if (match.winner === null && typeof a === "number" && typeof b === "number") {
          list.push({ round: r, match: m, teams: [a, b] });
        }
      });
    });
    return list;
  }

  function championOf(bracket) {
    const last = bracket.rounds[bracket.rounds.length - 1][0];
    return last.winner;
  }

  function roundName(bracket, r) {
    const fromEnd = bracket.rounds.length - 1 - r;
    if (fromEnd === 0) return "Τελικός";
    if (fromEnd === 1) return "Ημιτελικοί";
    if (fromEnd === 2) return "Προημιτελικοί";
    return `Γύρος ${r + 1}`;
  }

  /** Starting points for the two teams of a bracket match. */
  function headStartFor(bracket, slots) {
    const hs = bracket.headStarts || [];
    return [hs[slots[0]] || 0, hs[slots[1]] || 0];
  }

  function formatForRound(bracket, r) {
    return r === bracket.rounds.length - 1 ? bracket.finalFormat : bracket.matchFormat;
  }

  /** Total number of rounds (letters + numbers) still to play, without tiebreaks. */
  function remainingRounds(bracket) {
    let total = 0;
    bracket.rounds.forEach((round, r) => {
      const perMatch = formatById(formatForRound(bracket, r)).rounds.length;
      round.forEach((match) => {
        if (match.winner === null && match.slots[1] !== BYE) total += perMatch;
      });
    });
    return total;
  }

  return Object.freeze({
    LETTERS,
    NUMBERS,
    BYE,
    MAX_TEAMS,
    FORMATS,
    isMatchFormat,
    isBracketFormat,
    formatById,
    isOpenEnded,
    createMatch,
    currentRoundIndex,
    isTiebreak,
    nextRoundType,
    chooserOf,
    recordRound,
    undoRound,
    adjustScore,
    scoreLedger,
    carriedDeductions,
    reconcileDeductions,
    winnerOf,
    createBracket,
    setWinner,
    dependentResults,
    correctWinner,
    playableMatches,
    championOf,
    roundName,
    headStartFor,
    formatForRound,
    remainingRounds,
  });
});

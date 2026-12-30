"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const T = require("../../src/tournament.js");

test("a standard match is letters, letters, numbers like the original show", () => {
  const match = T.createMatch(["Ε΄", "Στ΄"], "standard");
  assert.deepEqual(match.rounds, ["letters", "letters", "numbers"]);
  assert.equal(T.nextRoundType(match), "letters");
});

test("the choosing team alternates every round", () => {
  let match = T.createMatch(["Α", "Β"], "standard");
  assert.equal(T.chooserOf(match), 0);
  match = T.recordRound(match, { type: "letters", points: [5, 0] });
  assert.equal(T.chooserOf(match), 1);
});

test("a match is decided after its rounds unless the score is tied", () => {
  let match = T.createMatch(["Α", "Β"], "short");
  match = T.recordRound(match, { type: "letters", points: [6, 6] });
  assert.equal(T.winnerOf(match), null);
  match = T.recordRound(match, { type: "numbers", points: [7, 7] });
  assert.equal(T.winnerOf(match), null);
  assert.equal(T.isTiebreak(match), true);
  assert.equal(T.nextRoundType(match), "numbers");
  match = T.recordRound(match, { type: "numbers", points: [0, 10] });
  assert.equal(T.winnerOf(match), 1);
  assert.equal(T.nextRoundType(match), null);
});

test("undo and manual adjustment change the score", () => {
  let match = T.createMatch(["Α", "Β"], "standard");
  match = T.recordRound(match, { type: "letters", points: [7, 0] });
  match = T.adjustScore(match, 1, 3);
  assert.deepEqual(match.scores, [7, 3]);
  match = T.undoRound(match);
  assert.deepEqual(match.scores, [0, 3]);
  assert.equal(match.history.length, 0);
});

test("a four-team bracket has semi-finals and a final", () => {
  let b = T.createBracket(["Ε1", "Ε2", "Στ1", "Στ2"]);
  assert.equal(b.rounds.length, 2);
  assert.equal(T.roundName(b, 0), "Ημιτελικοί");
  assert.equal(T.roundName(b, 1), "Τελικός");
  assert.equal(T.formatForRound(b, 0), "standard");
  assert.equal(T.formatForRound(b, 1), "final");
  assert.deepEqual(T.playableMatches(b).map((m) => m.teams), [[0, 1], [2, 3]]);
  b = T.setWinner(b, 0, 0, 1);
  b = T.setWinner(b, 0, 1, 2);
  assert.deepEqual(T.playableMatches(b), [{ round: 1, match: 0, teams: [1, 2] }]);
  b = T.setWinner(b, 1, 0, 2);
  assert.equal(T.championOf(b), 2);
  assert.equal(T.playableMatches(b).length, 0);
});

test("byes go to the first teams and meet winners of played matches", () => {
  const b = T.createBracket(["Α", "Β", "Γ", "Δ", "Ε", "Ζ"]);
  assert.equal(b.rounds.length, 3);
  const first = b.rounds[0];
  assert.deepEqual(first.map((m) => m.slots), [[0, T.BYE], [2, 3], [1, T.BYE], [4, 5]]);
  // The bye teams are already placed in the semi-finals.
  assert.deepEqual(b.rounds[1].map((m) => m.slots), [[0, null], [1, null]]);
  assert.deepEqual(T.playableMatches(b).map((m) => m.teams), [[2, 3], [4, 5]]);
});

test("three teams: one bye, then a final", () => {
  const b = T.createBracket(["Δ΄", "Ε΄", "Στ΄"]);
  assert.deepEqual(b.rounds[0].map((m) => m.slots), [[0, T.BYE], [1, 2]]);
  assert.deepEqual(b.rounds[1][0].slots, [0, null]);
});

test("remainingRounds counts the letters and numbers rounds left", () => {
  const b = T.createBracket(["Α", "Β", "Γ", "Δ"]);
  // Two standard semi-finals (3 rounds each) + a final (6 rounds).
  assert.equal(T.remainingRounds(b), 12);
});

test("a head start gives the younger team starting points", () => {
  let match = T.createMatch(["Δ΄", "Στ΄"], "short", [6, 0]);
  assert.deepEqual(match.scores, [6, 0]);
  match = T.recordRound(match, { type: "letters", points: [4, 9] });
  match = T.undoRound(match);
  assert.deepEqual(match.scores, [6, 0]);
  match = T.recordRound(match, { type: "letters", points: [4, 9] });
  match = T.recordRound(match, { type: "numbers", points: [7, 7] });
  assert.equal(T.winnerOf(match), 0); // 17 – 16
});

test("bracket head starts follow their teams, skipping empty rows", () => {
  const b = T.createBracket(["Γ1", "", "Στ1", "Δ1", "Ε1"], { headStarts: [9, 99, 0, 6, 3] });
  assert.deepEqual(b.teams, ["Γ1", "Στ1", "Δ1", "Ε1"]);
  assert.deepEqual(b.headStarts, [9, 0, 6, 3]);
  assert.deepEqual(T.headStartFor(b, [0, 1]), [9, 0]);
});

test("createBracket rejects too few teams", () => {
  assert.throws(() => T.createBracket(["Μόνη"]));
});

test("free play has no fixed rounds and never declares a winner", () => {
  let match = T.createMatch(["Α", "Β"], "free");
  assert.equal(T.isOpenEnded(match), true);
  match = T.recordRound(match, { type: "letters", points: [8, 0] });
  assert.equal(T.winnerOf(match), null);
  assert.equal(T.isTiebreak(match), false);
  assert.equal(T.nextRoundType(match), null);
});

test("scores never drop below zero through correction or undo", () => {
  let match = T.createMatch(["Α", "Β"], "standard");
  assert.deepEqual(T.adjustScore(match, 0, -1).scores, [0, 0]);
  match = T.recordRound(match, { type: "letters", points: [5, 2] });
  match = T.adjustScore(match, 0, -1);
  assert.deepEqual(match.scores, [4, 2]);
  assert.deepEqual(T.undoRound(match).scores, [0, 0]);
});

test("correcting a winner replaces the team and clears every dependent result", () => {
  let b = T.createBracket(["1", "2", "3", "4", "5", "6", "7", "8"]);
  for (const m of [0, 1, 2, 3]) b = T.setWinner(b, 0, m, m * 2);
  b = T.setWinner(b, 1, 0, 0);
  b = T.setWinner(b, 1, 1, 4);
  b = T.setWinner(b, 2, 0, 0);
  const before = structuredClone(b);
  assert.deepEqual(T.dependentResults(b, 0, 0), [{ round: 1, match: 0 }, { round: 2, match: 0 }]);
  const fixed = T.correctWinner(b, 0, 0);
  assert.deepEqual(b, before);
  assert.equal(fixed.rounds[0][0].winner, 1);
  assert.deepEqual(fixed.rounds[1][0], { slots: [1, 2], winner: null });
  assert.deepEqual(fixed.rounds[1][1], { slots: [4, 6], winner: 4 });
  assert.deepEqual(fixed.rounds[2][0], { slots: [null, 4], winner: null });
  assert.equal(T.championOf(fixed), null);
  assert.deepEqual(T.dependentResults(b, 2, 0), []);
  assert.equal(T.championOf(T.correctWinner(b, 2, 0)), 4);
});

test("only a played match can be corrected", () => {
  const b = T.createBracket(["1", "2", "3"]);
  assert.throws(() => T.correctWinner(b, 0, 0)); // bye
  assert.throws(() => T.correctWinner(b, 0, 1)); // not played
});

test("a bracket needs formats that produce a winner", () => {
  for (const options of [
    { matchFormat: "free" }, { finalFormat: "free" }, { matchFormat: "unknown" }, { finalFormat: "toString" },
    { matchFormat: ["short"] }, { finalFormat: ["free"] },
  ]) {
    assert.throws(() => T.createBracket(["1", "2"], options), JSON.stringify(options));
  }
});

test("a decided match changes winner only through correction", () => {
  const b = T.setWinner(T.createBracket(["1", "2", "3", "4"]), 0, 0, 0);
  assert.throws(() => T.setWinner(b, 0, 0, 1));
  assert.equal(T.correctWinner(b, 0, 0).rounds[0][0].winner, 1);
});

test("an unknown, inherited or non-string format falls back to the standard format", () => {
  for (const id of ["unknown", "toString", "__proto__", undefined, ["free"], { toString: null }]) {
    assert.equal(T.formatById(id), T.FORMATS.standard);
  }
});

test("an injected fair first chooser persists through alternating play, reveal, reload and undo", () => {
  for (const [seed, first] of [[() => 0, 0], [() => 0.999999, 1]]) {
    let calls = 0;
    let match = T.createMatch(["A", "B"], "final", [3, 5], () => { calls++; return seed(); });
    assert.equal(calls, 1);
    assert.equal(match.firstChooser, first);
    const order = [];
    for (const type of match.rounds) {
      order.push(T.chooserOf(match));
      match = T.recordRound(match, { type, points: [0, 0] });
      assert.equal(T.chooserOf(match, true), order.at(-1));
      match = JSON.parse(JSON.stringify(match));
    }
    assert.deepEqual(order, [first, 1-first, first, 1-first, first, 1-first]);
    assert.deepEqual(match.scores, [3, 5]);
    assert.equal(T.chooserOf(T.undoRound(match)), order.at(-1));
  }
  const old = T.createMatch(["A", "B"], "standard");
  delete old.firstChooser;
  assert.equal(T.chooserOf(old), 0);
});

test("injected bracket draw allocates byes without bias from signup order and retains team identities", () => {
  const high = () => 0.999999;
  const low = () => 0;
  const names = ["A", "", "B", "C", "D", "E", "F"];
  const headStarts = [11, 99, 7, 23, 4, 19, 31];
  const ordered = T.createBracket(names, { headStarts, rng: high });
  const drawn = T.createBracket(names, { headStarts, rng: low });
  assert.deepEqual(ordered.teams, drawn.teams);
  assert.deepEqual(drawn.headStarts, [11, 7, 23, 4, 19, 31]);
  assert.deepEqual(ordered.rounds[0].map(m => m.slots), [[0,T.BYE],[2,3],[1,T.BYE],[4,5]]);
  assert.notDeepEqual(drawn.rounds, ordered.rounds);
  const seen = drawn.rounds[0].flatMap(m => m.slots).filter(n => n !== T.BYE);
  assert.deepEqual(seen.slice().sort(), [0,1,2,3,4,5]);
  const playable = T.playableMatches(drawn);
  assert.deepEqual(playable.map(m => m.teams), [[3,4],[5,0]]);
  assert.deepEqual(playable.map(m => T.headStartFor(drawn, m.teams)), [[4,19],[31,11]]);
  assert.deepEqual(JSON.parse(JSON.stringify(drawn)), drawn);
});

test("manual corrections survive undo and rescoring, including a temporarily carried deduction", () => {
  let match = T.createMatch(["A", "B"], "short");
  const letters = { type: "letters", points: [0, 0] };
  const numbers = { type: "numbers", points: [10, 0] };
  match = T.recordRound(T.recordRound(match, letters), numbers);
  match = T.adjustScore(match, 0, -1);
  assert.deepEqual(match.scores, [9, 0]);
  assert.deepEqual(match.adjustments, [-1, 0]);
  const reopened = T.undoRound(match);
  assert.deepEqual(reopened.scores, [0, 0]);
  assert.deepEqual(reopened.adjustments, [-1, 0]);
  assert.deepEqual(T.carriedDeductions(reopened), [1, 0]);
  assert.deepEqual(T.recordRound(reopened, numbers).scores, [9, 0]);
  assert.deepEqual(T.adjustScore(reopened, 0, -1), reopened);
  const forgiven = T.adjustScore(reopened, 0, 1);
  assert.deepEqual(forgiven.adjustments, [0, 0]);
  assert.deepEqual(forgiven.scores, [0, 0]);
  assert.deepEqual(T.recordRound(forgiven, numbers).scores, [10, 0]);
});

test("head starts and signed corrections are independent of round awards", () => {
  const entry = { type: "letters", points: [4, 9] };
  let match = T.createMatch(["A","B"], "short", [6, 0]);
  assert.deepEqual(match.adjustments,[0,0]);
  match = T.recordRound(match, entry);
  match = T.adjustScore(match,0,-7);
  match = T.adjustScore(match,1,2);
  assert.deepEqual(match.scores,[3,11]);
  assert.deepEqual(match.adjustments,[-7,2]);
  const reopened = T.undoRound(match);
  assert.deepEqual(reopened.headStart,[6,0]);
  assert.deepEqual(reopened.scores,[0,2]);
  assert.deepEqual(T.carriedDeductions(reopened),[1,0]);
  assert.deepEqual(T.recordRound(reopened,entry).scores,[3,11]);
  const restored = JSON.parse(JSON.stringify(reopened));
  assert.deepEqual(T.recordRound(restored,entry).scores,[3,11]);
});

test("scores reject unsafe arithmetic rather than overflow or lose a correction", () => {
  const match = T.adjustScore(T.createMatch(["A","B"],"free"),0,Number.MAX_SAFE_INTEGER);
  assert.deepEqual(match.scores,[Number.MAX_SAFE_INTEGER,0]);
  assert.throws(()=>T.adjustScore(match,0,1),RangeError);
  assert.throws(()=>T.recordRound(match,{type:"letters",points:[1,0]}),RangeError);
  assert.deepEqual(match.adjustments,[Number.MAX_SAFE_INTEGER,0]);
  assert.deepEqual(match.history,[]);
});

test("explicit reconciliation cancels only carried deductions, not other manual corrections", () => {
  let match = T.createMatch(["A","B"], "short");
  match = T.recordRound(match,{type:"letters",points:[0,0]});
  match = T.recordRound(match,{type:"numbers",points:[10,0]});
  match = T.adjustScore(match,0,-1);
  match = T.adjustScore(match,1,2);
  match = T.undoRound(match);
  const resolved = T.reconcileDeductions(match);
  assert.deepEqual(resolved.adjustments,[0,2]);
  assert.deepEqual(resolved.scores,match.scores);
  assert.deepEqual(resolved.history,match.history);
  assert.deepEqual(match.adjustments,[-1,2]);
  assert.deepEqual(T.carriedDeductions(resolved),[0,0]);
});

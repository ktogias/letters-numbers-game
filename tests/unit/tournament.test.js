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

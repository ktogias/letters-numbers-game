"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const numbers = require("../../src/numbers.js");
const random = require("../../src/random.js");

/** Replay recorded steps with the drawn tiles only; they must end at `value`. */
function assertWitness(tiles, info, value) {
  const pool = [...tiles];
  const apply = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => a / b };
  for (const { a, b, op, result } of info.steps) {
    for (const operand of [a, b]) {
      const at = pool.indexOf(operand);
      assert.ok(at >= 0, `${tiles}: ${operand} is not available`);
      pool.splice(at, 1);
    }
    assert.equal(apply[op](a, b), result);
    assert.ok(Number.isInteger(result) && result > 0);
    pool.push(result);
  }
  assert.equal(info.steps.length, info.operations);
  assert.equal(info.steps.at(-1).result, value);
}

test("solver solutions are accepted by the answer checker (40 seeded rounds)", () => {
  const rng = random.seeded(2026);
  for (let i = 0; i < 40; i += 1) {
    const round = numbers.createRound(i % 5, {}, rng);
    const written = round.solution.steps.map(numbers.stepText).join("\n");
    const checked = numbers.checkCalculation(written, round.numbers);
    assert.equal(checked.ok, true, `${round.numbers} → ${round.target}: ${written}`);
    assert.equal(checked.value, round.target);
  }
});

test("easy targets (at most two operations) exist for every large-number choice", () => {
  const rng = random.seeded(99);
  for (let large = 0; large <= 4; large += 1) {
    for (let i = 0; i < 5; i += 1) {
      const round = numbers.createRound(large, { targetMin: 101, targetMax: 500, maxOperations: 2 }, rng);
      assert.equal(round.solution.distance, 0);
      assert.ok(round.solution.operations <= 2);
      assert.ok(round.target >= 101 && round.target <= 500);
    }
  }
});


// Independent exhaustive reference without identity-result pruning.
test("solver identity pruning retains every optimal reachable target", () => {
  for (const tiles of [[6,3,9,2], [9,3,6,3], [1,1,2,2], [4,2,8,2], [5,5,1,10]]) {
    const expected = new Map();
    const visit = (pool) => {
      for (const a of pool) {
        if (a.v <= 2000) {
          const old = expected.get(a.v);
          if (!old || a.ops < old.ops || (a.ops === old.ops && a.peak < old.peak)) expected.set(a.v, a);
        }
      }
      for (let i=0; i<pool.length; ++i) for (let j=i+1; j<pool.length; ++j) {
        const [a,b] = [pool[i],pool[j]];
        const values = [a.v+b.v,a.v*b.v,Math.abs(a.v-b.v),a.v/b.v,b.v/a.v];
        const rest = pool.filter((_,k)=> k!==i && k!==j);
        for (const v of values) if (v>0 && Number.isInteger(v)) {
          visit([...rest,{ v,ops:a.ops+b.ops+1,peak:Math.max(a.peak,b.peak,v) }]);
        }
      }
    };
    visit(tiles.map(v=>({v,ops:0,peak:v})));
    const actual = numbers.analyze(tiles);
    assert.equal(actual.size, expected.size, String(tiles));
    for (const [v,ref] of expected) {
      assert.deepEqual([actual.get(v)?.operations,actual.get(v)?.peak], [ref.ops,ref.peak], `${tiles} -> ${v}`);
      if (ref.ops) assertWitness(tiles, actual.get(v), v);
    }
  }
});

test("operation-bounded analysis preserves every target and optimal witness within the bound", () => {
  for(const tiles of [[1,2,3,4,5,6],[1,1,2,2,3,3],[25,50,75,100,2,9]]) {
    const full=numbers.analyze(tiles,2000);
    for(const max of [1,2,3,4,5]) {
      const expected=[...full].filter(([,v])=>v.operations<=max).map(([v,i])=>[v,i.operations,i.peak]).sort((a,b)=>a[0]-b[0]);
      const got=[...numbers.analyze(tiles,2000,max)].map(([v,i])=>[v,i.operations,i.peak]).sort((a,b)=>a[0]-b[0]);
      assert.deepEqual(got,expected);
      for(const [v,info] of numbers.analyze(tiles,2000,max)) if(info.operations) assertWitness(tiles,info,v);
    }
  }
});

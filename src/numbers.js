/*
 * Numbers round: drawing the six numbers, choosing a reachable target,
 * solving, and checking a team's calculation.
 *
 * Rule used throughout: every intermediate result must be a positive integer
 * (no fractions, no zero, no negative numbers), and each drawn number may be
 * used at most once.
 */
(function (root, factory) {
  const isNode = typeof module === "object" && module.exports;
  const random = isNode ? require("./random.js") : root.LNG.random;
  const api = factory(random);
  if (isNode) {
    module.exports = api;
  } else {
    root.LNG.numbers = api;
  }
})(typeof self !== "undefined" ? self : this, function (random) {
  "use strict";

  const SMALL = Object.freeze([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10]);
  const LARGE = Object.freeze([25, 50, 75, 100]);

  const DEFAULT_RULES = Object.freeze({
    count: 6,
    maxLargeNumbers: 4,
    targetMin: 101,
    targetMax: 500,
    /** Upper bound on the operations needed for the chosen target (1..5). */
    maxOperations: 3,
    /** "own", "closest", or "tiebreak" for a match decider. */
    scoring: "own",
    /** Points by distance from the target: [maxDistance, points] pairs. */
    tiers: Object.freeze([
      Object.freeze([0, 10]),
      Object.freeze([5, 7]),
      Object.freeze([10, 5]),
    ]),
  });

  const SYMBOLS = Object.freeze({ "+": "+", "-": "−", "*": "×", "/": "÷" });

  function drawNumbers(largeCount, rng, count) {
    const n = count || DEFAULT_RULES.count;
    const large = Math.max(0, Math.min(LARGE.length, largeCount | 0, n));
    const r = rng || random.system;
    const big = random.shuffle(r, LARGE.slice()).slice(0, large);
    const small = random.shuffle(r, SMALL.slice()).slice(0, n - large);
    return big.concat(small);
  }

  /**
   * Explore every calculation with the given numbers. Returns a Map from each
   * reachable value in [1, limit] to { operations, steps }, keeping the
   * solution with the fewest operations and, among those, the one whose
   * largest intermediate result is smallest (easier for children). A step is { a, op, b, result } with
   * op one of + - * /.
   */
  function analyze(numbers, limit, maxOperations = numbers.length - 1) {
    const maxValue = limit || 2000;
    const found = new Map();
    const n = numbers.length;
    // Node pool: index < n are the drawn numbers; later entries are results.
    const value = numbers.slice();
    const left = new Array(n).fill(-1);
    const right = new Array(n).fill(-1);
    const oper = new Array(n).fill("");
    const opsCount = new Array(n).fill(0);
    const peak = numbers.slice();

    function collectSteps(id, out) {
      if (left[id] < 0) return;
      collectSteps(left[id], out);
      collectSteps(right[id], out);
      out.push({ a: value[left[id]], op: oper[id], b: value[right[id]], result: value[id] });
    }

    function record(id) {
      const v = value[id];
      if (v > maxValue) return;
      const prev = found.get(v);
      const ops = opsCount[id];
      if (prev && (prev.operations < ops || (prev.operations === ops && prev.peak <= peak[id]))) return;
      const steps = [];
      collectSteps(id, steps);
      found.set(v, { operations: ops, steps, peak: peak[id] });
    }

    for (let i = 0; i < n; i += 1) record(i);

    function search(items, used = 0) {
      const len = items.length;
      // Any solution using k operations has a construction with exactly k
      // merges and no unrelated intermediate calculations. Deeper branches
      // cannot yield a newly optimal solution within the configured bound.
      if (len < 2 || used >= maxOperations) return;
      for (let i = 0; i < len - 1; i += 1) {
        for (let j = i + 1; j < len; j += 1) {
          let a = items[i];
          let b = items[j];
          if (value[a] < value[b]) {
            const t = a;
            a = b;
            b = t;
          }
          const va = value[a];
          const vb = value[b];
          const rest = [];
          for (let k = 0; k < len; k += 1) if (k !== i && k !== j) rest.push(items[k]);
          const candidates = [];
          // An operation yielding either input is dominated by that input:
          // reuse it directly with fewer operations and no larger peak. Unused
          // tiles are allowed, so pruning preserves every optimal solution.
          candidates.push(["+", va + vb]);
          if (vb !== 1) candidates.push(["*", va * vb]);
          if (va !== vb && va - vb !== vb) candidates.push(["-", va - vb]);
          if (vb !== 1 && va % vb === 0 && va / vb !== vb) candidates.push(["/", va / vb]);
          for (const [op, result] of candidates) {
            if (!Number.isSafeInteger(result) || result <= 0) continue;
            const id = value.length;
            value.push(result);
            left.push(a);
            right.push(b);
            oper.push(op);
            opsCount.push(1 + opsCount[a] + opsCount[b]);
            peak.push(Math.max(result, peak[a], peak[b]));
            record(id);
            rest.push(id);
            search(rest, used + 1);
            rest.pop();
            value.pop();
            left.pop();
            right.pop();
            oper.pop();
            opsCount.pop();
            peak.pop();
          }
        }
      }
    }

    search(numbers.map((_, i) => i));
    return found;
  }

  /**
   * Best solution for a target: exact if possible, otherwise the closest
   * reachable value (fewest operations on ties).
   */
  function solve(numbers, target, analysis) {
    const table = analysis || analyze(numbers, Math.max(2000, target * 2));
    let best = null;
    for (const [v, info] of table) {
      const distance = Math.abs(v - target);
      if (
        !best ||
        distance < best.distance ||
        (distance === best.distance && info.operations < best.operations)
      ) {
        best = { value: v, distance, operations: info.operations, steps: info.steps };
      }
    }
    return best;
  }

  /**
   * Choose a target in [targetMin, targetMax] that can be reached exactly
   * with 1..maxOperations operations (a drawn number itself is never the
   * target). Returns null if none exists.
   */
  function chooseTarget(numbers, rules, rng, analysis) {
    const r = Object.assign({}, DEFAULT_RULES, rules);
    const table = analysis || analyze(numbers, Math.max(2000, r.targetMax * 2), r.maxOperations);
    const options = [];
    for (const [v, info] of table) {
      if (v >= r.targetMin && v <= r.targetMax && info.operations >= 1 && info.operations <= r.maxOperations) {
        options.push(v);
      }
    }
    if (options.length === 0) return null;
    options.sort((x, y) => x - y);
    return random.pick(rng || random.system, options);
  }

  /**
   * True when a one-operation target is feasible for at least one draw with
   * the selected number of large tiles. The two operands must fit the draw
   * quotas, and there must be enough other tiles to fill the draw without
   * including the target itself (which would permit a zero-operation solution).
   */
  function oneOperationFeasible(largeCount, rules) {
    const pool = SMALL.concat(LARGE);
    for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        const a = pool[i], b = pool[j];
        const usedLarge = Number(a >= 25) + Number(b >= 25);
        if (usedLarge > largeCount || 2 - usedLarge > rules.count - largeCount) continue;
        const table = analyze([a, b], rules.targetMax, 1);
        for (const [value, info] of table) {
          if (info.operations !== 1 || value < rules.targetMin) continue;
          if (LARGE.filter(n => n !== value).length >= largeCount &&
              SMALL.filter(n => n !== value).length >= rules.count - largeCount) return true;
        }
      }
    }
    return false;
  }

  /**
   * Return only choices not proven impossible by a cheap settings preflight.
   * For one-operation settings the pair check is exact. For more operations,
   * the product of the largest allowed tiles is an upper bound: those tiles
   * are all >= 2, so the bounding product dominates both addition and
   * multiplication, and subtraction/division cannot increase it. Passing
   * this necessary bound does not guarantee success on a random draw.
   */
  function allowedLargeCounts(rules) {
    const r = Object.assign({}, DEFAULT_RULES, rules);
    const cap = Math.min(LARGE.length, r.count, r.maxLargeNumbers);
    if (!Number.isInteger(cap) || cap < 0) return [];
    if (!Number.isInteger(r.count) || r.count < 4 || r.count > 6) return [];
    if (!Number.isInteger(r.maxOperations) || r.maxOperations < 1 || r.maxOperations > 5) return [];
    if (!Number.isFinite(r.targetMin) || !Number.isFinite(r.targetMax) || r.targetMin > r.targetMax) return [];
    const choices = [];
    for (let k = 0; k <= cap; k++) {
      if (r.maxOperations === 1) {
        if (oneOperationFeasible(k, r)) choices.push(k);
        continue;
      }
      // Slice(-0) would select the entire pool; explicitly handle zero quotas.
      const large = k ? LARGE.slice(-k) : [];
      const small = k < r.count ? SMALL.slice(-(r.count - k)) : [];
      const upperBound = large.concat(small).sort((a,b) => b-a)
        .slice(0, r.maxOperations + 1).reduce((p,n) => p*n, 1);
      if (upperBound >= r.targetMin) choices.push(k);
    }
    return choices;
  }

  function targetFailure() {
    const error = new Error("Δεν βρέθηκε στόχος που να βγαίνει με αυτούς τους αριθμούς.");
    error.messageEl = error.message;
    error.messageEn = "No reachable target was found for these numbers.";
    return error;
  }

  /** Draw numbers and a reachable target in one go. */
  function createRound(largeCount, rules, rng) {
    const r = Object.assign({}, DEFAULT_RULES, rules);
    const source = rng || random.system;
    if (!allowedLargeCounts(r).includes(largeCount)) throw targetFailure();
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const numbers = drawNumbers(largeCount, source, r.count);
      const analysis = analyze(numbers, Math.max(2000, r.targetMax * 2), r.maxOperations);
      const target = chooseTarget(numbers, r, source, analysis);
      if (target !== null) {
        return { numbers, target, solution: solve(numbers, target, analysis) };
      }
    }
    throw targetFailure();
  }

  function stepText(step) {
    return `${step.a} ${SYMBOLS[step.op]} ${step.b} = ${step.result}`;
  }

  // ---------------------------------------------------------------------
  // Checking a team's calculation
  // ---------------------------------------------------------------------

  class CalcError extends Error {
    constructor(code, message, messageEn) {
      super(message);
      this.code = code;
      this.messageEn = messageEn;
    }
  }

  const OPERATOR_ALIASES = new Map([
    ["+", "+"],
    ["-", "-"], ["−", "-"], ["–", "-"], ["—", "-"],
    ["*", "*"], ["×", "*"], ["x", "*"], ["X", "*"], ["χ", "*"], ["Χ", "*"], ["·", "*"], ["⋅", "*"],
    ["/", "/"], ["÷", "/"], [":", "/"],
  ]);

  const MAX_CALC_LENGTH = 1024;
  const MAX_CALC_TOKENS = 128;
  const MAX_CALC_DEPTH = 32;
  const MAX_CALC_STEPS = 32;

  function tooComplex() {
    return new CalcError("too-complex", "Η πράξη είναι υπερβολικά μεγάλη ή σύνθετη. Γράψτε λιγότερα βήματα.",
      "The calculation is too long or complex. Enter fewer steps.");
  }

  function unsafeInteger() {
    return new CalcError("unsafe-integer", "Οι αριθμοί και τα αποτελέσματα πρέπει να είναι ακέραιοι, μεγαλύτεροι από το μηδέν και όχι υπερβολικά μεγάλοι για το παιχνίδι.",
      "Numbers and results must be whole numbers greater than zero and not too large for the game.");
  }

  function tokenize(text) {
    const tokens = [];
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (/\s/.test(ch)) {
        i += 1;
      } else if (/[0-9]/.test(ch)) {
        let j = i;
        while (j < text.length && /[0-9]/.test(text[j])) j += 1;
        const value = Number(text.slice(i, j));
        if (!Number.isSafeInteger(value) || value <= 0) throw unsafeInteger();
        tokens.push({ type: "num", value });
        i = j;
      } else if (OPERATOR_ALIASES.has(ch)) {
        tokens.push({ type: "op", value: OPERATOR_ALIASES.get(ch) });
        i += 1;
      } else if ("()[]".includes(ch)) {
        tokens.push({ type: ch });
        i += 1;
      } else {
        throw new CalcError("syntax", `Άγνωστο σύμβολο «${ch}».`, `Unknown symbol “${ch}”.`);
      }
      if (tokens.length > MAX_CALC_TOKENS) throw tooComplex();
    }
    return tokens;
  }

  /** Parse with the usual precedence (× ÷ before + −, left to right). */
  function parse(tokens) {
    let pos = 0;
    const peek = () => tokens[pos];

    function primary(depth) {
      if (depth > MAX_CALC_DEPTH) throw tooComplex();
      const t = peek();
      if (!t) throw new CalcError("syntax", "Η πράξη τελειώνει απότομα.", "The calculation ends unexpectedly.");
      if (t.type === "num") {
        pos += 1;
        return { kind: "num", value: t.value };
      }
      if (t.type === "(" || t.type === "[") {
        pos += 1;
        const node = expression(depth + 1);
        const closing = t.type === "(" ? ")" : "]";
        if (peek()?.type !== closing) {
          throw new CalcError("syntax", `Χρειάζεται «${closing}» για να κλείσει το «${t.type}».`, `Expected “${closing}” to close “${t.type}”.`);
        }
        pos += 1;
        return node;
      }
      throw new CalcError("syntax", "Λείπει ένας αριθμός.", "A number is missing.");
    }

    function term(depth) {
      let node = primary(depth);
      while (peek() && peek().type === "op" && (peek().value === "*" || peek().value === "/")) {
        const op = tokens[pos].value;
        pos += 1;
        node = { kind: "op", op, left: node, right: primary(depth) };
      }
      return node;
    }

    function expression(depth) {
      let node = term(depth);
      while (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
        const op = tokens[pos].value;
        pos += 1;
        node = { kind: "op", op, left: node, right: term(depth) };
      }
      return node;
    }

    const tree = expression(0);
    if (pos !== tokens.length) throw new CalcError("syntax", "Η πράξη δεν είναι σωστά γραμμένη.", "The calculation is not written correctly.");
    return tree;
  }

  function apply(op, a, b) {
    let result;
    if (op === "+") result = a + b;
    else if (op === "-") result = a - b;
    else if (op === "*") result = a * b;
    else {
      if (b === 0 || a % b !== 0) {
        throw new CalcError("fraction", `Η διαίρεση ${a} ÷ ${b} δεν βγάζει ακέραιο.`, `Division ${a} ÷ ${b} does not give a whole number.`);
      }
      result = a / b;
    }
    if (result <= 0) {
      throw new CalcError("non-positive", `Το ${a} ${SYMBOLS[op]} ${b} δεν δίνει θετικό αριθμό.`, `${a} ${SYMBOLS[op]} ${b} does not give a positive number.`);
    }
    if (!Number.isSafeInteger(result)) throw unsafeInteger();
    return result;
  }

  /** Remove one occurrence of v from the pool, or throw. */
  function take(pool, v) {
    const idx = pool.indexOf(v);
    if (idx < 0) {
      throw new CalcError("unavailable", `Ο αριθμός ${v} δεν είναι διαθέσιμος (ή χρησιμοποιήθηκε ήδη).`, `Number ${v} is unavailable (or has already been used).`);
    }
    pool.splice(idx, 1);
  }

  function evaluateTree(node, pool, steps) {
    if (node.kind === "num") {
      take(pool, node.value);
      return node.value;
    }
    const a = evaluateTree(node.left, pool, steps);
    const b = evaluateTree(node.right, pool, steps);
    const result = apply(node.op, a, b);
    steps.push({ a, op: node.op, b, result });
    return result;
  }

  /**
   * Check a calculation written either as one expression, e.g.
   * "(75 + 25) × 3 − 7", or as steps separated by new lines, commas or
   * semicolons, e.g. "75 + 25 = 100, 100 × 3 = 300". Later steps may use the
   * results of earlier ones.
   *
   * Returns { ok: true, value, steps }, or a failure with a stable code,
   * localized message and both messageEl/messageEn for restored rounds.
   */
  function checkCalculation(text, numbers, language = "el") {
    try {
      const input = String(text || "");
      if (input.length > MAX_CALC_LENGTH) throw tooComplex();
      const source = input.trim();
      if (!source) throw new CalcError("empty", "Δεν δόθηκε πράξη.", "No calculation was entered.");
      if (!Array.isArray(numbers) || numbers.some((n) => !Number.isSafeInteger(n) || n <= 0)) throw unsafeInteger();
      const pool = numbers.slice();
      const steps = [];
      let value;
      if (source.includes("=")) {
        const parts = source.split(/[\n;,]+/).map((s) => s.trim()).filter(Boolean);
        if (parts.length > MAX_CALC_STEPS) throw tooComplex();
        for (const part of parts) {
          const sides = part.split("=");
          if (sides.length !== 2 || !sides[0].trim()) {
            throw new CalcError("syntax", `Το βήμα «${part}» δεν είναι σωστά γραμμένο.`, `Step “${part}” is not written correctly.`);
          }
          const claimedTokens = tokenize(sides[1]);
          if (claimedTokens.length !== 1 || claimedTokens[0].type !== "num") {
            throw new CalcError("syntax", `Το βήμα «${part}» δεν είναι σωστά γραμμένο.`, `Step “${part}” is not written correctly.`);
          }
          const tree = parse(tokenize(sides[0]));
          const result = evaluateTree(tree, pool, steps);
          if (claimedTokens[0].value !== result) {
            throw new CalcError("arithmetic", `Στο βήμα «${part}» το σωστό αποτέλεσμα είναι ${result}.`, `In step “${part}”, the correct result is ${result}.`);
          }
          pool.push(result);
          value = result;
        }
      } else {
        value = evaluateTree(parse(tokenize(source)), pool, steps);
      }
      return { ok: true, value, steps };
    } catch (err) {
      if (err instanceof CalcError) return { ok: false, code: err.code,
        message: language === "en" ? err.messageEn : err.message,
        messageEl: err.message, messageEn: err.messageEn };
      throw err;
    }
  }

  function pointsForDistance(distance, rules) {
    const tiers = (rules && rules.tiers) || DEFAULT_RULES.tiers;
    for (const [maxDistance, points] of tiers) {
      if (distance <= maxDistance) return points;
    }
    return 0;
  }

  /**
   * Award a numbers round. `results` holds one checkCalculation() result (or
   * null) per team. With scoring "own" every valid answer scores by its
   * distance; with "closest" only the closest valid answer scores (equal
   * distances both score). A tiebreak awards one point for a unique nearest
   * valid answer at any distance.
   */
  function awardNumbers(results, target, rules) {
    const scoring = (rules && rules.scoring) || DEFAULT_RULES.scoring;
    if (scoring === "own") {
      return results.map((res) =>
        res && res.ok ? pointsForDistance(Math.abs(res.value - target), rules) : 0
      );
    }
    const distances = results.map((res) => res && res.ok ? Math.abs(res.value - target) : Infinity);
    const best = Math.min(...distances);
    if (!Number.isFinite(best)) return results.map(() => 0);
    if (scoring === "tiebreak") {
      const unique = distances.indexOf(best) === distances.lastIndexOf(best);
      return distances.map((distance) => unique && distance === best ? 1 : 0);
    }
    return distances.map((distance) => distance === best ? pointsForDistance(best, rules) : 0);
  }

  return Object.freeze({
    SMALL,
    LARGE,
    DEFAULT_RULES,
    drawNumbers,
    analyze,
    solve,
    chooseTarget,
    allowedLargeCounts,
    createRound,
    stepText,
    checkCalculation,
    pointsForDistance,
    awardNumbers,
  });
});

"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

test("an alternate browser game root cannot supply host-process fixture code", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lng-ux-root-test-"));
  try {
    const game = path.join(tmp, "game");
    const output = path.join(tmp, "evidence");
    const marker = path.join(tmp, "host-module-ran");
    fs.mkdirSync(path.join(game, "src"), { recursive: true });
    // Harmless Node-only canary; no actual browser is needed for this test.
    fs.writeFileSync(path.join(game, "src", "tournament.js"),
      `require("node:fs").writeFileSync(${JSON.stringify(marker)}, "executed"); throw Error("alternate host module");\n`);
    const missingBrowser = path.join(tmp, "nonexistent-browser");
    const harness = path.resolve(__dirname, "../browser/ux-matrix.cjs");
    const child = spawnSync(process.execPath, [harness], {
      env: { ...process.env, TMPDIR: tmp, LNG_GAME_ROOT: game, LNG_UX_OUTPUT: output, LNG_CHROME_BIN: missingBrowser },
      encoding: "utf8", timeout: 10000,
    });
    assert.ifError(child.error);
    assert.equal(fs.existsSync(marker), false, "alternate game-root JavaScript ran in Node");
    assert.notEqual(child.status, 0, "the deliberately nonexistent browser must fail");
    assert.match(child.stderr, /ENOENT/, "harness should reach browser launch, not load the alternate source in Node");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

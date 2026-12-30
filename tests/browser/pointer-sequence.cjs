"use strict";
const { setTimeout: sleep } = require("node:timers/promises");

// Keep real dispatch, hit testing and rendering. CDP timestamps are epoch
// seconds. Space them by the requested intervals so rendering and driver
// latency cannot turn a 300 ms burst into a deliberate retry after 400 ms.
function pointerSequence(command, touch = false) {
  let timeMs = Date.now();
  return {
    wait(ms) {
      timeMs += ms;
      return sleep(ms);
    },
    async click(position, clickCount) {
      const timestamp = timeMs / 1000;
      if (touch) {
        await command("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [position], timestamp });
        await command("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [], timestamp });
      } else {
        for (const type of ["mousePressed", "mouseReleased"]) {
          await command("Input.dispatchMouseEvent", { type, ...position, button: "left", clickCount, timestamp });
        }
      }
    },
  };
}

module.exports = pointerSequence;

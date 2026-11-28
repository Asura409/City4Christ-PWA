import { test } from "node:test";
import assert from "node:assert/strict";
import { formatCountdown } from "../src/lib/countdown.js";

test("countdowns include days, hours, minutes and seconds", () => {
  assert.equal(formatCountdown(0), "00h 00m 00s");
  assert.equal(formatCountdown(61_000), "00h 01m 01s");
  assert.equal(formatCountdown(90_061_000), "1d 01h 01m 01s");
  assert.equal(formatCountdown(-1), "00h 00m 00s");
});

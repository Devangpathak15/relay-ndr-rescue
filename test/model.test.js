import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, installed } from "../intent.js";
import { start, message } from "../agent.js";
test(
  "installed Qwen model classifies four unseen phrases locally",
  { skip: !installed() },
  async () => {
    for (const [text, expected] of [
      ["please send a representative", "human"],
      ["can i use my digital wallet", "pay"],
      ["my location has moved", "address"],
      ["try again later", "slot"],
    ]) {
      assert.equal(await classify({}, text), expected);
    }
  },
);
test(
  "hybrid conversation requires explicit payment intent and confirmation",
  { skip: !installed() },
  async () => {
    const c = start({
      brand: "Relay QA",
      reason_code: "COD_NOT_READY",
      payment_mode: "COD",
    });
    const writes = [],
      api = { write: async (e, action) => writes.push(action) };
    await message(c, "Can I use my digital wallet?", api);
    assert.ok(
      c.history.some(
        (x) => x.who === "system" && x.text === "Local model suggestion · pay",
      ),
    );
    assert.equal(c.proposal, undefined);
    await message(c, "pay online", api);
    assert.equal(writes.length, 0);
    await message(c, "yes", api);
    assert.deepEqual(writes, ["payment-mode"]);
    assert.match(c.history.at(-1).text, /pending/);
  },
);

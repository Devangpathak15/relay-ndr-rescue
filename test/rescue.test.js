import { test } from "node:test";
import assert from "node:assert/strict";
import { start, message, tick, dateIST, deliver } from "../agent.js";
import { client } from "../tms.js";
const monday = Date.parse("2026-12-21T05:00Z");
function setup() {
  const writes = [],
    c = start({
      reason_code: "CUSTOMER_NOT_REACHABLE",
      brand: "Test",
      address: { city: "Goa" },
    });
  const api = {
    check: async (p) => p === "403001",
    write: async (e, a, b) => writes.push({ a, b }),
  };
  return { c, writes, api, send: (t) => message(c, t, api, () => {}, monday) };
}
test("lost acknowledgement and 500 reuse one key", async () => {
  const ids = new Set();
  let calls = 0;
  const api = client(
    "retry",
    async (url, opts) => {
      ids.add(opts.headers["Idempotency-Key"]);
      calls++;
      if (calls === 1) throw Error("lost");
      return Response.json({}, { status: calls === 2 ? 500 : 200 });
    },
    async () => {},
  );
  await api.write({ awb: "test", ndr_id: "1" }, "reattempt", {
    date: "2026-12-22",
  });
  assert.equal(calls, 3);
  assert.equal(ids.size, 1);
  assert.ok([...ids][0]);
});
test("pagination follows next_page", async () => {
  const api = client("pages", async (url) =>
    Response.json(
      url.endsWith("page=1")
        ? { data: [1], next_page: 3 }
        : { data: [2], next_page: null },
    ),
  );
  const all = [];
  for await (const p of api.pages()) all.push(...p);
  assert.deepEqual(all, [1, 2]);
});
test("split fields and correction before confirmation", async () => {
  const { send, writes } = setup();
  for (const t of ["tomorrow", "morning", "actually evening"]) await send(t);
  assert.equal(writes.length, 0);
  await send("yes");
  await send("yes");
  assert.equal(writes.length, 1);
  assert.equal(writes[0].b.slot, "evening");
});
test("Sunday and out of window rejected", async () => {
  const { send, writes } = setup();
  for (const t of ["2026-12-27 morning", "yes", "2026-12-25 afternoon", "yes"])
    await send(t);
  assert.equal(writes.length, 0);
  assert.equal(dateIST(0, Date.parse("2026-12-20T19:00Z")), "2026-12-21");
});
test("serviceability rejected, preserve landmark for corrected PIN", async () => {
  const { send, writes } = setup();
  await send("Flat 7, Park Road, near Library, 999999");
  await send("403001");
  await send("yes");
  assert.equal(writes[0].b.landmark, "Library");
  assert.equal(writes[0].b.pincode, "403001");
});
test("STOP during takeover suppresses all further messages", async () => {
  const { c, send, writes } = setup();
  c.state = "Human";
  await send("STOP");
  const n = c.history.length;
  await send("tomorrow");
  tick(c, 1, c.created + 20);
  assert.equal(c.history.length, n);
  assert.equal(writes[0].a, "opt-out");
});
test("one reminder then human queue", () => {
  const { c } = setup();
  for (let n = 1; n < 9; n++) tick(c, 10, c.created + n * 10);
  assert.equal(c.history.filter((x) => x.who === "agent").length, 2);
  assert.equal(c.state, "Ops");
});
test("uncertain write stays pending and can recover", async () => {
  const { c, send, api } = setup();
  api.write = async () => {
    throw Error();
  };
  await send("pay online");
  await send("yes");
  assert.equal(c.state, "Ops");
  assert.ok(c.pending);
  const restored = structuredClone(c);
  await deliver(restored, { write: async () => {} }, () => {});
  assert.equal(restored.result, "prepaid");
  assert.equal(restored.pending, undefined);
});
test("unrelated yes cannot accept a discarded proposal", async () => {
  const { send, writes } = setup();
  for (const t of ["cancel", "give me a refund", "yes"]) await send(t);
  assert.equal(writes.length, 0);
});

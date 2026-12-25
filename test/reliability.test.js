import { test } from "node:test";
import assert from "node:assert/strict";
import { client } from "../tms.js";
import { start, event, tick } from "../agent.js";
import { callOnce } from "../voice.js";

test("31st request waits for the rolling window, independent key stays available", async (t) => {
  let time = 1_000_000;
  t.mock.method(Date, "now", () => time);
  const transport = async () => Response.json({ serviceable: true });
  const delays = [];
  const wait = async (ms) => {
    time += ms;
    delays.push(ms);
  };
  const a = client("bucketA", transport, wait);
  for (let n = 0; n < 30; n++) await a.check("123456");
  await client("bucketB", transport, wait).check("123456");
  assert.equal(delays.length, 0);
  await a.check("123456");
  assert.equal(delays.length, 1);
  assert.ok(delays[0] >= 60000);
});
test("HTTP 429 respects Retry-After and retries a read", async (t) => {
  let time = 2_000_000,
    n = 0;
  t.mock.method(Date, "now", () => time);
  const api = client(
    "throttle",
    async () =>
      ++n === 1
        ? new Response("", { status: 429, headers: { "Retry-After": "7" } })
        : Response.json({ serviceable: true }),
    async (ms) => {
      time += ms;
    },
  );
  assert.equal(await api.check("123456"), true);
  assert.ok(time >= 2_007_000);
});
test("invalid write stops on 422 without retrying", async () => {
  let n = 0;
  const api = client("invalid", async () => {
    n++;
    return new Response("", { status: 422 });
  });
  await assert.rejects(api.write({ awb: "AWB", ndr_id: "id" }, "address", {}), {
    status: 422,
  });
  assert.equal(n, 1);
});
test("valid consent queues a mock call exactly once after the desk handoff", async () => {
  const c = start({
    brand: "Test",
    customer: { preferred_language: "ta", phone: "9000000000" },
    reason_code: "COD_NOT_READY",
    awb: "test",
  });
  c.source = "Live";
  tick(c, 100, c.created + 100);
  tick(c, 100, c.created + 201);
  const env = {
    VOICE_MODE: "twilio",
    VOICE_CONSENT: "test=+919000000000",
    TWILIO_FROM: "+12025550123",
    TWILIO_AUTH_TOKEN: "test",
    TWILIO_ACCOUNT_SID: "AC" + "b".repeat(32),
  };
  const received = [];
  const fake = async (url, init) => {
    received.push(init.body.get("Twiml"));
    return Response.json({ status: "queued" }, { status: 201 });
  };
  await callOnce(c, () => {}, event, env, fake);
  await callOnce(c, () => {}, event, env, fake);
  assert.equal(received.length, 1);
  assert.match(received[0], /ta-IN/);
  assert.equal(c.voice, "queued");
});

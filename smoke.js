// Creates one disposable NDR in your sandbox. Run in a separate data directory.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import { client } from "./tms.js";
import { dateIST } from "./agent.js";
const key =
  process.env.TEST_KEY || JSON.parse(readFileSync(process.argv[2])).api_key;
const server = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    HOST: "127.0.0.1",
    PORT: "35471",
    ENABLE_EVAL: "1",
    DATA_DIR: mkdtempSync(join(tmpdir(), "ndr-")),
    TMS_API_KEY: "",
    PILOT_FILE: "",
  },
});
try {
  const r = await fetch(
    "https://d2fx6o52qv8n2b.cloudfront.net/v1/sandbox/ndr",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        reason_code: "CUSTOMER_NOT_REACHABLE",
        language: "en",
        customer_name: "Pilot Test",
      }),
    },
  );
  assert.ok(r.ok, "fixture HTTP " + r.status);
  const fixture = await r.json(),
    awb = fixture.awb || fixture.data?.awb;
  if (!awb) throw Error(Object.keys(fixture).join(","));
  await wait(500);
  async function post(path, body) {
    const res = await fetch(
      "http://127.0.0.1:35471/api/eval/conversations" + path,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    assert.equal(res.status, 200);
    return res.json();
  }
  const init = await post("", { awb, tms_api_key: key });
  assert.ok(init.messages.length);
  const reply = (text) =>
    post("/" + init.conversation_id + "/messages", { text });
  const day = new Date(dateIST(1)).getUTCDay() ? 1 : 2;
  console.log(await reply(day === 1 ? "kal shaam" : "parso shaam"));
  console.log(await Promise.all([reply("haan"), reply("haan")]));
  const s = await client(key).shipment(awb);
  console.log(
    s.status,
    s.next_attempt?.date,
    s.next_attempt?.slot,
    s.timeline.length,
  );
  assert.equal(s.next_attempt.date, dateIST(day));
  assert.equal(s.next_attempt.slot, "evening");
} finally {
  server.kill();
}

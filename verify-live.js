// Uses only synthetic NDRs created in the supplied sandbox.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { client } from "./tms.js";
import { dateIST } from "./agent.js";

const remote=process.env.RELAY_URL;
const base=new URL(remote||"http://127.0.0.1:35473");
if (remote) {
  assert.ok((base.protocol==="https:"||base.hostname==="127.0.0.1")&&!base.username&&!base.password&&base.pathname==="/"&&!base.search&&!base.hash);
  const health=await fetch(new URL("/health",base),{redirect:"error"});
  assert.ok(health.ok,"Health check failed");
  const status=await health.json();
  assert.ok(status.model_ready&&status.eval_enabled,"Model or eval hooks unavailable");
  assert.equal((await fetch(new URL("/api/list",base),{redirect:"error"})).status,401);
  console.log("Model ready · evaluation enabled · desk protected");
}
async function disposable(){
 const r=await fetch("https://d2fx6o52qv8n2b.cloudfront.net/v1/sandbox/tenants",{
 method:"POST",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:"Relay endpoint QA"})});
 assert.ok(r.ok,"Test tenant setup failed: "+r.status);
 const {api_key}=await r.json();
 assert.ok(api_key);
 return api_key;
}
const key = remote?await disposable():process.env.TEST_KEY || (process.argv[2]?JSON.parse(readFileSync(process.argv[2])).api_key:await disposable());
const tms = client(key);
const server = remote?null:spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    HOST: "127.0.0.1",
    PORT: "35473",
    ENABLE_EVAL: "1",
    DATA_DIR: mkdtempSync(join(tmpdir(), "relay-")),
    TMS_API_KEY: "",
    PILOT_FILE: "",
    VOICE_MODE: "off",
  },
});
async function post(path, body) {
  const r = await fetch(
    base.origin+"/api/eval/conversations" + path,
    {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  assert.equal(r.status, 200);
  return r.json();
}
const offset = new Date(dateIST(1)).getUTCDay() ? 1 : 2;
const cases = [
  [
    "ADDRESS_ISSUE",
    "en",
    ["Flat 44, Rose Road, near Library, 56003", "560038", "yes"],
    (s) =>
      s.address.line1.includes("44") &&
      s.address.landmark === "Library" &&
      String(s.address.pincode) === "560038",
  ],
  [
    "COD_NOT_READY",
    "hi",
    ["मुझे ऑनलाइन भुगतान करना है", "हाँ"],
    (s) => s.payment_mode === "PREPAID_PENDING",
  ],
  [
    "CUSTOMER_REFUSED",
    "ta",
    ["எனக்கு வேண்டாம், திருப்பி அனுப்புங்கள்", "ஆம்"],
    (s) => /RTO|RETURN/i.test(s.status),
  ],
  [
    "CUSTOMER_NOT_REACHABLE",
    "en",
    ["STOP", "tomorrow morning"],
    (s) => s.opted_out === true && !s.next_attempt,
  ],
  [
    "FUTURE_DELIVERY_REQUESTED",
    "en",
    [offset === 1 ? "kal" : "parso", "shaam", "haan"],
    (s) =>
      s.next_attempt?.date === dateIST(offset) &&
      s.next_attempt.slot === "evening",
  ],
];
try {
  if(server)await once(server.stdout, "data");
  for (const [reason_code, language, turns, verify] of [...cases].sort(
    (a, b) => Number(a[2][0] === "STOP") - Number(b[2][0] === "STOP"),
  )) {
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
            reason_code,
            language,
            customer_name: "Relay QA",
          }),
        },
      );
      assert.ok(r.ok, "fixture HTTP " + r.status);
      const data = await r.json(),
        awb = data.awb || data.data?.awb;
      const init = await post("", { awb, tms_api_key: key });
      assert.ok(init.messages.length);
      const reply = (text) =>
        post("/" + init.conversation_id + "/messages", { text });
      for (const t of turns.slice(0, -1)) await reply(t);
      const responses = await Promise.all([
        reply(turns.at(-1)),
        reply(turns.at(-1)),
      ]);
      const s = await tms.shipment(awb);
      console.log(
        reason_code,
        s.status,
        s.payment_mode,
        "events",
        s.timeline.length,
        "replies",
        responses.map((r) => r.messages.length),
      );
      assert.ok(verify(s), "read-back mismatch");
      assert.equal(
        responses.reduce((n, r) => n + r.messages.length, 0),
        turns[0] === "STOP" ? 0 : 1,
      );
      assert.equal(s.timeline.length, 2);
    } catch (err) {
      console.log(
        reason_code,
        "failed",
        err.code || err.status || "network",
        err.message.slice(0, 65),
      );
      process.exitCode = 1;
    }
  }
} finally {
  server?.kill();
}

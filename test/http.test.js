import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("isolated chat, operator takeover, STOP, and disabled eval hooks", async () => {
  const token = "local-desk-test";
  const server = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      HOST: "127.0.0.1",
      PORT: "35472",
      OPS_TOKEN: token,
      DATA_DIR: mkdtempSync(join(tmpdir(), "rescue-http-")),
      ENABLE_EVAL: "0",
      PILOT_FILE: "",
      TMS_API_KEY: "",
    },
  });
  try {
    await once(server.stdout, "data");
    const request = (path, body, access = token) =>
      fetch("http://127.0.0.1:35472/api/" + path, {
        method: body ? "POST" : "GET",
        headers: { Authorization: "Bearer " + access },
        body: body ? JSON.stringify(body) : undefined,
      });
    assert.equal((await request("eval/conversations", {})).status, 404);
    const rows = await (await request("list")).json();
    const id = rows[0].id,
      path = "conversations/" + id;
    const { channel } = await (await request(path)).json();
    assert.equal((await request("list", null, channel)).status, 401);
    assert.equal(
      (await request("chat/" + rows[1].id, null, channel)).status,
      404,
    );
    const demoPath = "conversations/" + rows[1].id;
    assert.equal((await request(demoPath + "/silence", {})).status, 200);
    assert.equal((await request(demoPath + "/silence", {})).status, 409);
    const simulated = await (await request(demoPath)).json();
    assert.equal(simulated.state, "Ops");
    const route="chat/"+rows[1].id;
    const receiver=async body=>(await request(route,body,simulated.channel)).json();
    assert.equal((await receiver()).call.state,"ringing");
    assert.equal((await request(route,{call:"answer"},channel)).status,404);
    const connected=await receiver({call:"answer"});
    assert.equal(connected.call.state,"answered");
    assert.equal((await request(route,{call:"answer"},simulated.channel)).status,409);
    const audio=await request(connected.call.clip.replace(/^\//,"../"));
    assert.equal(audio.headers.get("content-type"),"audio/mpeg");
    assert.ok((await audio.arrayBuffer()).byteLength>30000);
    assert.equal((await receiver({call:"chat"})).call,null);
    assert.equal((await (await request(demoPath)).json()).state,"Active");
    await receiver({text:"pay online"});
    await receiver({text:"yes"});
    assert.equal((await (await request(demoPath)).json()).result,"prepaid");
    assert.equal(simulated.history.filter((h) => h.who === "agent").length, 2);
    const chat = async (text) =>
      (await request("chat/" + id, { text }, channel)).json();
    await request(path + "/takeover", {});
    const first = await chat("tomorrow morning");
    assert.equal(first.history.at(-1).who, "customer");
    assert.equal(
      (await request(path + "/reply", { text: "free delivery" })).status,
      409,
    );
    await request(path + "/reply", { text: "How can I help?" });
    const last = await chat("STOP");
    assert.equal(last.closed, true);
    assert.equal(last.history.at(-3).who, "ops");
    assert.deepEqual(await chat("yes"), last);
  } finally {
    server.kill();
  }
});

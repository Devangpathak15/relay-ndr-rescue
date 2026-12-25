import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
execFileSync(process.execPath,["build-vercel.js"]);
const {practice}=await import("../web-dist/demo/practice.js");
test("public examples require confirmation and never write to a transport",async()=>{
  const expected=["reattempt","address_update","prepaid","rto","reattempt"];
  const rows=await practice("list");
  assert.equal(rows.length,5);
  for(const [i,c] of rows.entries()){
    const send=text=>practice("conversations/"+c.id+"/messages",{text});
    const proposed=await send(c.example);
    assert.ok(proposed.proposal);
    assert.equal(proposed.result,undefined);
    const finished=await send(proposed.example);
    assert.equal(finished.result,expected[i]);
    await send(proposed.example);
    assert.equal(finished.history.filter(h=>h.text.includes("Demo write")).length,1);
  }
});
test("demo no reply, browser call, handoff, refund guard and STOP",async()=>{
  const c=await practice("demo",{index:0});
  const act=(action,body)=>practice("conversations/"+c.id+"/"+action,body);
  assert.equal((await act("silence")).call.state,"ringing");
  assert.equal((await act("call",{call:"answer"})).call.state,"answered");
  await act("call",{call:"chat"});
  assert.equal((await act("takeover")).state,"Human");
  await assert.rejects(act("reply",{text:"Guaranteed refund"}));
  assert.equal((await act("messages",{text:"STOP"})).state,"Opted out");
  assert.equal((await act("messages",{text:"yes"})).state,"Opted out");
});

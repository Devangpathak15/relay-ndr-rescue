import { script, callOnce, eligible } from "../voice.js";
import {callInfo,ring,transition} from "../browser-call.js";
import { installed, classify } from "../hosted-intent.js";
import {
  randomUUID,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { client, hash } from "../tms.js";
import { start, tick, event, message, deliver, unsafe } from "../agent.js";

import {get,put,head,BlobNotFoundError,BlobPreconditionFailedError} from '@vercel/blob';
const env=process.env,admin=env.OPS_TOKEN;
if(!admin||admin.length<32||!env.DATA_SECRET||env.DATA_SECRET.length<32)throw Error('Missing secrets');
const secret=Buffer.from(hash(env.DATA_SECRET),'hex');
const modelReady=(await classify({},'please send a representative'))==='human';
const listening=new Map();
function seal(c) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", secret, iv);
  const body = Buffer.concat([
    cipher.update(JSON.stringify(c)),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}
function open(buf) {
  const dec = createDecipheriv("aes-256-gcm", secret, buf.slice(0, 12));
  dec.setAuthTag(buf.slice(12, 28));
  return JSON.parse(Buffer.concat([dec.update(buf.slice(28)), dec.final()]));
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  const url=new URL(req.url,'https://localhost');
  const path=url.searchParams.get('route')?'/api/'+url.searchParams.get('route'):url.pathname;
  const post=req.method==='POST';
  function send(obj,status=200){res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(obj))}
  if(path==='/health'||path==='/api/health')return send({ok:true,model_ready:modelReady,model:'nearest-centroid',eval_enabled:env.ENABLE_EVAL==='1'});
  try{
      const evaluation = path.startsWith("/api/eval/");
      if (evaluation && (env.ENABLE_EVAL !== "1" || !post))
        return send({}, 404);
      const customer = path.match(/^\/api\/chat\/([\w-]+)$/);
      if (
        !evaluation &&
        !customer &&
        admin &&
        req.headers.authorization !== "Bearer " + admin
      )
        return send({}, 401);
      if (
        !evaluation &&
        req.headers.origin &&
        new URL(req.headers.origin).host !== req.headers.host
      )
        return send({}, 403);

    let b={};
    if(post){
      try{
        if(req.body!==undefined)b=typeof req.body==='string'?JSON.parse(req.body):req.body;
        else {let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>8192)return send({},413)}b=JSON.parse(raw)}
        if(JSON.stringify(b).length>8192)return send({},413);
      }catch{return send({},400)}
    }
    for(let n=0;n<6;n++){
      try{
        const response=await execute(path,post,b,req,customer,evaluation);
        return send(...response);
      }catch(e){
        if(!(e instanceof BlobPreconditionFailedError))throw e; if(n===5)console.error("Storage conflict");
        await new Promise(r=>setTimeout(r,100+Math.random()*300));
      }
    }
    send({},409);
  }catch(e){ console.error('Request failed',e.name,e.status);send({},e.status||503) }
}
async function execute(path,post,b,req,customer,evaluation){
const visible = (c) => ({
  id: c.id,
  awb: c.e.awb,
  brand: c.e.brand,
  reason: c.e.reason_code,
  lang: c.lang,
  state: muted(c) ? "Opted out" : c.state,
  created: c.created,
  finished: c.finished,
  result: c.result,
  source: c.source,
  updated: c.history.at(-1).at,
  contacted: c.history.some((h) => h.who === "agent"),
  sent: c.history.filter((h) => ["agent", "ops"].includes(h.who)).length,
});
const replies = (c, n) =>
  c.history
    .slice(n)
    .filter((h) => h.who === "agent")
    .map(({ text }) => ({ text }));


const name='state/relay-v1.bin',options={access:'private'};
let etag,dirty=false;
try{etag=(await head(name)).etag}catch(e){if(!(e instanceof BlobNotFoundError))throw e}
const snap=await get(name,{...options,useCache:false});
if(!!etag!==!!snap)throw new BlobPreconditionFailedError();
const chats = new Map(),
  byEvent = new Map(),
  locks = new Map(),
  blocked = new Set();
const contact = (c) =>
  c.e.customer?.phone ? hash(c.key + "|" + c.e.customer.phone) : c.id;
function index(c) {
  chats.set(c.id, c);
  byEvent.set(hash(c.key + "|" + c.e.ndr_id), c);
  if (c.blocked) blocked.add(contact(c));
}

if(snap)for(const c of open(Buffer.from(await new Response(snap.stream).arrayBuffer())))index(c);
function save(c){dirty=true;if(c.blocked)blocked.add(contact(c))}
async function flush(){
  if(!dirty)return;
  const result=await put(name,seal([...chats.values()]),{...options,addRandomSuffix:false,allowOverwrite:!!etag,ifMatch:etag});
  etag=result.etag;dirty=false;
}
function add(e, key = "", source = "Demo") {
  const old = byEvent.get(hash(key + "|" + e.ndr_id));
  if (old) return old;
  const c = { ...start(e), id: randomUUID(), key, source };
  if (blocked.has(contact(c))) {
    c.history.pop();
    event(c, "system", "Contact suppressed · previous opt-out");
    c.blocked = true;
    c.state = "Opted out";
  }
  index(c);
  save(c);
  return c;
}
const muted = (c) => blocked.has(contact(c));
function serial(c, fn) {
  const k = contact(c),
    p = (locks.get(k) || Promise.resolve()).then(fn);
  const next = p
    .catch(() => {})
    .finally(() => {
      if (locks.get(k) === next) locks.delete(k);
    });
  locks.set(k, next);
  return p;
}
function api(c) {
  return {...transport(c),predict:text=>classify(c,text)};
}
function transport(c) {
  return c.key
    ? client(c.key, fetch, undefined, (msg) => {
        event(c, "system", msg);
        save(c);
      })
    : {
        check: async (pin) => !["999999", "000000"].includes(pin),
        write: async () =>
          event(c, "system", "Local simulator · no external write"),
      };
}
const demo = [
  "CUSTOMER_NOT_REACHABLE",
  "ADDRESS_ISSUE",
  "COD_NOT_READY",
  "CUSTOMER_REFUSED",
  "FUTURE_DELIVERY_REQUESTED",
];
function sample(i) {
  const id = randomUUID().slice(0, 8).toUpperCase();
  return add({
    awb: "DEMO" + id,
    ndr_id: id,
    brand: ["Wakefit", "Plum", "boAt", "Mamaearth", "Bewakoof"][i],
    reason_code: demo[i],
    address: { city: "Bengaluru" },
    customer: { preferred_language: ["en", "en", "hinglish", "hi", "ta"][i] },
    attempted_at: new Date().toISOString(),
  });
}

if(!snap)demo.forEach((_,i)=>sample(i));
  for (const c of chats.values()) {
    if(!locks.has(contact(c)) && c.browserCall && transition(c,muted(c)?"cancel":"expire"))save(c);
    if (muted(c) || locks.has(contact(c)) || c.state==="Writing") continue;
    const n = c.history.length;
    tick(c, Number(env.REMINDER_MS || 1800000));
    if(n!==c.history.length && listening.get(c.id)>Date.now())ring(c);
    if (n !== c.history.length) save(c);

}
let result;
function send(obj,status=200){result=[obj,status]}
async function route(){
      if (post && (!b || typeof b !== "object" || Array.isArray(b)))
        return send({}, 400);
      if (path === "/api/eval/conversations") {
        if (
          typeof b.awb !== "string" ||
          !/^[\w-]{3,80}$/.test(b.awb) ||
          typeof b.tms_api_key !== "string" ||
          !b.tms_api_key.trim() ||
          /[\r\n]/.test(b.tms_api_key) ||
          b.tms_api_key.length > 512
        )
          return send({}, 400);
        const e = await client(b.tms_api_key).find(b.awb);
        if (!e) return send({}, 404);
        const c = add(e, b.tms_api_key, "Eval");
        return send({
          conversation_id: c.id,
          messages: muted(c) ? [] : replies(c, 0).slice(0, 1),
        });
      }
      if (customer) {
        const c = chats.get(customer[1]);
        if (
          !c ||
          !c.channel ||
          req.headers.authorization !== "Bearer " + c.channel
        )
          return send({}, 404);
        await serial(c, async () => {
          if(!post&&c.source==="Demo"&&!muted(c))listening.set(c.id,Date.now()+20000);
          if(post&&b.call&&!muted(c)){
            if(!["answer","decline","end","chat"].includes(b.call)||!transition(c,b.call))return send({},409);
            save(c);
          }else if (post && !muted(c)) {
            if (
              typeof b.text !== "string" ||
              !b.text.trim() ||
              b.text.length > 1200
            )
              return send({}, 400);
            transition(c,"cancel");
            await message(c, b.text, api(c), async checkpoint => {save(c);if(checkpoint)await flush()});
            save(c);
          }
          send({
            call:muted(c)?null:callInfo(c),
            brand: c.e.brand,
            closed: muted(c) || ["Resolved", "Closed"].includes(c.state),
            history: c.history.filter((h) => h.who !== "system"),
          });
        });
        return;
      }
      if (path === "/api/list" && post) return send({}, 405);
      if (path === "/api/list")
        return send(
          [...chats.values()]
            .map(visible)
            .sort((a, b) => b.updated - a.updated),
        );
      if (
        path === "/api/demo" &&
        post &&
        Number.isInteger(b.index) &&
        demo[b.index]
      )
        return send(visible(sample(Number(b.index))));
      const m = path.match(
        /^\/api\/(eval\/)?conversations\/([\w-]+)(?:\/(messages|takeover|release|reply|retry|silence))?$/,
      );
      const c = m && chats.get(m[2]),
        op = m?.[3];
      if (!c || (evaluation && (op !== "messages" || !c.key)))
        return send({}, 404);
      if (!post && !op) {
        if (!c.channel) {
          c.channel = randomBytes(24).toString("hex");
          save(c);
        }
        return send({
          ...visible(c),
          channel: c.channel,
          call:muted(c)?null:callInfo(c),
          separate:listening.get(c.id)>Date.now(),
          preview:
            c.source === "Demo" && !muted(c) && !c.replied && !c.voice
              ? script(c)
              : null,
          model: installed(),
          proposal: c.proposal?.action,
          history: c.history,
          pending: !!c.pending,
          attempted: c.e.attempted_at,
        });
      }
      if (!post) return send({}, 405);
      await serial(c, async () => {
        if (muted(c) && !(op === "retry" && c.pending?.action === "opt-out"))
          return send({ messages: [] });
        if(c.state==="Writing" && op==="messages")return send({messages:[]});
        const n = c.history.length;
        if (
          ["messages", "reply"].includes(op) &&
          (typeof b.text !== "string" || !b.text.trim() || b.text.length > 1200)
        )
          return send({}, 400);
        if (
          op === "silence" &&
          c.source === "Demo" &&
          !c.voice &&
          !c.replied &&
          ["Waiting", "Ops"].includes(c.state)
        ) {
          event(c, "system", "Demo · fast-forward unanswered chat");
          if (!c.reminded) tick(c, 1, c.created + 1);
          tick(c, 1, c.reminded + 1);
          if(!ring(c))return send({},409);
          save(c);
          return send({ok:true});
        }
        if (op === "messages") {
          transition(c,"cancel");
          await message(c, b.text, api(c), async checkpoint => {save(c);if(checkpoint)await flush()});
        }
        else if (op === "retry" && c.pending)
          await deliver(c, api(c), async checkpoint => {save(c);if(checkpoint)await flush()});
        else if (
          op === "takeover" &&
          !c.pending &&
          !["Closed", "Resolved"].includes(c.state)
        ) {
          transition(c,"cancel");
          c.state = "Human";
          delete c.proposal;
          event(c, "system", "Desk took over");
        } else if (op === "release" && c.state === "Human") {
          c.state = "Active";
          c.misses = 0;
          c.fields = {};
          event(c, "system", "Automation resumed");
        } else if (
          op === "reply" &&
          c.state === "Human" &&
          !unsafe.test(b.text) &&
          !/https?:\/\/|\b(?:OTP|CVV|PIN number|password)\b/i.test(b.text)
        )
          event(c, "ops", b.text);
        else return send({}, 409);
        save(c);
        send({ messages: replies(c, n) });
      });

}
await route();
await flush();
return result||[{},404];
}

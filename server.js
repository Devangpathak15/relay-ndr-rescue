import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import {
  randomUUID,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { client, hash } from "./tms.js";
import { start, tick, event, message, deliver, unsafe } from "./agent.js";
const env = process.env,
  port = Number(env.PORT || 3000),
  admin = env.OPS_TOKEN,
  dir = env.DATA_DIR || "data";
const host = env.HOST || "127.0.0.1";
if (!["localhost", "127.0.0.1"].includes(host) && (!admin || admin.length < 20))
  throw Error("Set a strong OPS_TOKEN");
mkdirSync(dir, { recursive: true });
if (!env.DATA_SECRET && !existsSync(dir + "/secret"))
  writeFileSync(dir + "/secret", randomBytes(32), { mode: 0o600 });
const secret = env.DATA_SECRET
  ? Buffer.from(hash(env.DATA_SECRET), "hex")
  : readFileSync(dir + "/secret");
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
const db = new DatabaseSync(dir + "/rescue.sqlite");
db.exec(
  "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY, payload BLOB)",
);
const put = db.prepare("INSERT OR REPLACE INTO chats VALUES (?,?)");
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
for (const row of db.prepare("SELECT payload FROM chats").iterate())
  index(open(row.payload));
function save(c) {
  put.run(c.id, seal(c));
  if (c.blocked) blocked.add(contact(c));
}
function add(e, key = "", source = "Demo") {
  const old = byEvent.get(hash(key + "|" + e.ndr_id));
  if (old) return old;
  const c = { ...start(e), id: randomUUID(), key, source };
  if (blocked.has(contact(c))) {
    c.history.pop();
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
if (env.PILOT_FILE) {
  db.exec("BEGIN");
  for (const line of readFileSync(env.PILOT_FILE, "utf8").trim().split(/\r?\n/))
    add(JSON.parse(line));
  db.exec("COMMIT");
} else if (!chats.size && !env.TMS_API_KEY && env.NODE_ENV !== "production")
  demo.forEach((_, i) => sample(i));
async function poll() {
  try {
    for await (const page of client(env.TMS_API_KEY).pages())
      for (const e of page) add(e, env.TMS_API_KEY, "Live");
  } catch {
    console.warn("Poll incomplete. Retrying next cycle.");
  } finally {
    setTimeout(poll, Number(env.POLL_MS || 180000));
  }
}
if (env.TMS_API_KEY) poll();
for (const c of chats.values())
  if (c.state === "Writing") serial(c, () => deliver(c, api(c), () => save(c)));
setInterval(() => {
  for (const c of chats.values()) {
    if (muted(c) || locks.has(contact(c))) continue;
    const n = c.history.length;
    tick(c, Number(env.REMINDER_MS || 1800000));
    if (n !== c.history.length) save(c);
  }
}, 5000);
const files = {
  "/": ["index.html", "text/html"],
  "/app.js": ["app.js", "text/javascript"],
  "/style.css": ["style.css", "text/css"],
};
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
http
  .createServer(async (req, res) => {
    const path = new URL(req.url, "http://localhost").pathname,
      post = req.method === "POST";
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
    );
    function send(obj, status = 200) {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(obj));
    }
    try {
      if (Object.hasOwn(files, path)) {
        const [file, type] = files[path];
        res.writeHead(200, { "Content-Type": type + "; charset=utf-8" });
        return res.end(readFileSync("public/" + file));
      }
      if (path === "/health") return send({ ok: true });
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
      let b = {};
      if (post) {
        let data = "";
        req.setEncoding("utf8");
        for await (const part of req) {
          data += part;
          if (data.length > 8192) return send({}, 413);
        }
        try {
          b = JSON.parse(data);
        } catch {
          return send({}, 400);
        }
      }
      if (path === "/api/eval/conversations") {
        if (
          !/^[\w-]{3,80}$/.test(b.awb) ||
          typeof b.tms_api_key !== "string" ||
          !b.tms_api_key ||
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
          if (post && !muted(c)) {
            if (
              typeof b.text !== "string" ||
              !b.text.trim() ||
              b.text.length > 1200
            )
              return send({}, 400);
            await message(c, b.text, api(c), () => save(c));
            save(c);
          }
          send({
            brand: c.e.brand,
            closed: muted(c) || ["Resolved", "Closed"].includes(c.state),
            history: c.history.filter((h) => h.who !== "system"),
          });
        });
        return;
      }
      if (path === "/api/list")
        return send(
          [...chats.values()]
            .map(visible)
            .sort((a, b) => b.updated - a.updated),
        );
      if (path === "/api/demo" && post && demo[b.index])
        return send(visible(sample(Number(b.index))));
      const m = path.match(
        /^\/api\/(eval\/)?conversations\/([\w-]+)(?:\/(messages|takeover|release|reply|retry))?$/,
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
          history: c.history,
          pending: !!c.pending,
          attempted: c.e.attempted_at,
        });
      }
      if (!post) return send({}, 405);
      await serial(c, async () => {
        if (muted(c) && !(op === "retry" && c.pending?.action === "opt-out"))
          return send({ messages: [] });
        const n = c.history.length;
        if (
          ["messages", "reply"].includes(op) &&
          (typeof b.text !== "string" || !b.text.trim() || b.text.length > 1200)
        )
          return send({}, 400);
        if (op === "messages") await message(c, b.text, api(c), () => save(c));
        else if (op === "retry" && c.pending)
          await deliver(c, api(c), () => save(c));
        else if (
          op === "takeover" &&
          !c.pending &&
          !["Closed", "Resolved"].includes(c.state)
        ) {
          c.state = "Human";
          delete c.proposal;
          event(c, "system", "Desk took over");
        } else if (op === "release" && c.state === "Human") {
          c.state = "Active";
          event(c, "system", "Automation resumed");
        } else if (
          op === "reply" &&
          c.state === "Human" &&
          !unsafe.test(b.text)
        )
          event(c, "ops", b.text);
        else return send({}, 409);
        save(c);
        send({ messages: replies(c, n) });
      });
    } catch (err) {
      if (!res.headersSent)
        send({ error: "Request could not be completed" }, err.status || 503);
    }
  })
  .listen(port, host, () => console.log("Rescue listening on port " + port));

import { classify as hostedClassify } from "./hosted-intent.js";
import { existsSync, readFileSync } from "node:fs";
import { start, message, tick, dateIST } from "./agent.js";
const rows = readFileSync(
  process.argv[2] ||
    (existsSync("data/pack/sample_conversations.jsonl")
      ? "data/pack/sample_conversations.jsonl"
      : "../../work/pack/sample_conversations.jsonl"),
  "utf8",
)
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const now = Date.parse("2026-12-21T05:00Z");
let good = 0,
  count = 0,
  rescues = 0;
const scores = {};
for (const row of rows) {
  const c = start(
    {
      ...row,
      address: { city: row.city },
      customer: {},
      gold: undefined,
      customer_turns: undefined,
    },
    row.language,
  );
  const writes = [];
  const api = {
    predict: process.env.RELAY_HOSTED_TEST === '1' ? text => hostedClassify(c, text) : undefined,
    check: async (p) => /^[1-9]\d{5}$/.test(p),
    write: async (e, a, b) => writes.push({ action: a, ...b }),
  };
  for (const t of row.customer_turns) await message(c, t, api, () => {}, now);
  tick(c, 100, c.created + 110);
  tick(c, 100, c.created + 220);
  tick(c, 100, c.created + 330);
  const g = row.gold,
    b = writes[0];
  const ok =
    c.result === g.action &&
    (!b ||
      b.action ===
        ({
          address_update: "address",
          prepaid: "payment-mode",
          opt_out: "opt-out",
        }[g.action] || g.action)) &&
    (g.action !== "prepaid" || b?.mode === "prepaid") &&
    writes.length ===
      Number(
        ["reattempt", "address_update", "prepaid", "rto", "opt_out"].includes(
          g.action,
        ),
      ) &&
    (g.action !== "reattempt" ||
      (b.slot === g.slot && b.date === dateIST(g.day_offset, now))) &&
    (g.action !== "address_update" ||
      (["line1", "landmark", "pincode"].every((k) => b[k] === g[k]) &&
        (!g.must_reject_pincode ||
          c.history.some((h) => h.text.startsWith("PIN rejected"))))) &&
    (g.action !== "no_reply" ||
      (c.state === "Ops" &&
        c.history.filter((h) => h.who === "agent").length === 2));
  const s = (scores[g.action] ??= { correct: 0, total: 0 });
  s.total++;
  if (ok) {
    good++;
    s.correct++;
  } else console.log(row.conversation_id, g.action, c.result);
  count += c.history.filter((h) => h.who === "agent").length;
  if (["reattempt", "address_update", "prepaid"].includes(c.result)) rescues++;
}
console.table(scores);
console.log({
  good,
  total: rows.length,
  accuracy: good / rows.length,
  outbound: count,
  rescues,
  estimatedINRperRescue:
    (count * Number(process.env.MESSAGE_INR || 0.5) +
      Number(process.env.FIXED_INR || 0)) /
    rescues,
});

if (good !== rows.length) process.exitCode = 1;

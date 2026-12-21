import { say, opening } from "./copy.js";
import { readFileSync } from "node:fs";
const policies = JSON.parse(
  readFileSync(new URL("./brands.json", import.meta.url)),
);
export const dateIST = (n = 0, now = Date.now()) =>
  new Date(now + 19800000 + n * 86400000).toISOString().slice(0, 10);
export function event(c, who, text) {
  c.history.push({ who, text, at: Date.now() });
}
export function start(e, lang = e.customer?.preferred_language || "en") {
  const policy = { ...policies.default, ...policies[e.brand] };
  const c = {
    e,
    policy,
    lang: policy.languages.includes(lang) ? lang : policy.languages[0],
    state: "Waiting",
    created: Date.now(),
    history: [],
    fields: {},
  };
  event(c, "system", "NDR received · " + e.reason_code);
  event(c, "agent", opening(c));
  return c;
}
export function tick(c, interval, now = Date.now()) {
  if (c.state !== "Waiting" || c.replied) return;
  if (!c.reminded && now - c.created >= interval) {
    c.reminded = now;
    event(c, "agent", say(c, "reminder") + " " + opening(c));
  } else if (c.reminded && now - c.reminded >= interval) {
    c.state = "Ops";
    c.result = "no_reply";
    event(c, "system", "No reply · assigned to desk");
  }
}
const yes =
  /^(yes|y|yeah|yep|sure|ok(?:ay)?|confirm(?:ed)?|correct|go ahead|please do|haan?|han|ji|theek hai|sahi hai|हाँ|हां|जी|ठीक है|ஆம்|சரி|👍)(?:[ ,.!।]*(?:yes|please|correct|do it|confirm|sahi hai|ji|सही है|சரி|பண்ணுங்க))?[ ,.!।]*$/i;
export const stop = (t) =>
  /^(?:please\s+)?stop\b(?! wasting)|\bunsubscribe\b|opt[ -]?out|stop messaging|message mat (?:bhej|kar)|संदेश बंद|செய்தி அனுப்ப வேண்டாம்/i.test(
    t.trim(),
  );
export const unsafe =
  /discount|refund|free (?:delivery|shipping)|cashback|छूट|रिफंड|मुफ़्त|தள்ளுபடி|பணத்தைத் திரும்ப/i;
function language(t, old) {
  if (/[\u0900-\u097f]/.test(t)) return "hi";
  if (/[\u0b80-\u0bff]/.test(t)) return "ta";
  if (
    /\b(kal|parso[n]?|aaj|nahi|nhi|hai|tha|kya|haan|bhej|karo|lunga|bhaiya|batao|chahiye|shaam|subah|dopahar|mat|paas)\b/i.test(
      t,
    )
  )
    return "hinglish";
  return /\b(i|please|my|the|you|today|tomorrow|yes|cancel|want|send|pay|give)\b/i.test(
    t,
  )
    ? "en"
    : old;
}
// Character trigram nearest-neighbour fallback for short, noisy intents.
// Only proposes clarification or a confirmation. Never authorizes a write.
function grams(s) {
  const padded = "  " + s.toLowerCase() + "  ";
  return new Set(
    Array.from({ length: padded.length - 2 }, (_, i) => padded.slice(i, i + 3)),
  );
}
const examples = Object.entries({
  prepaid: [
    "pay by card",
    "pay digitally",
    "online payment",
    "upi se payment",
    "pay in advance",
  ],
  rto: [
    "return to sender",
    "cancel my order",
    "send it back",
    "parcel nahi chahiye",
  ],
  ops: ["speak to a human", "talk to support", "customer care", "agent please"],
}).flatMap(([k, v]) => v.map((s) => [k, grams(s)]));
function nearest(t) {
  const g = grams(t);
  let best = 0.65,
    match;
  for (const [k, a] of examples) {
    const score =
      (2 * [...a].filter((x) => g.has(x)).length) / (a.size + g.size);
    if (score > best) {
      best = score;
      match = k;
    }
  }
  return match;
}
function parseAddress(raw, f) {
  const digits = raw.match(/\b\d{5,}\b/)?.[0];
  if (digits) f.pincode = digits;
  let s = raw
    .replace(
      /^.*(?:[।.] +|full address:\s*|address is\s+|it is\s+|address:\s*)/i,
      "",
    )
    .replace(/[, ]*(?:pin(?:\s*code)?|पिनकोड|பின்கோடு)?\s*[: -]*\d{5,}.*$/i, "")
    .trim();
  let m =
    s.match(
      /^(.*?)(?:,\s*|\s+|^)(?:near(?:by)?|landmark|लैंडमार्क|அடையாளம்)\s*[:=-]?\s*(.+)$/i,
    ) || s.match(/^(?:(.*),\s*)?([^,]+?)\s*(?:ke paas|के पास|அருகில்)$/i);
  if (m) {
    f.landmark = m[2].trim();
    s = m[1] || "";
  }
  if (/\d/.test(s) && s.length > 0) f.line1 = s.replace(/[, ]+$/, "");
  else if (s && f.line1 && /^\d+$/.test(f.line1)) f.line1 += ", " + s;
}
export async function deliver(c, api, save) {
  const { action, body, summary } = c.pending;
  try {
    await api.write(c.e, action, body);
    event(
      c,
      "system",
      (c.source === "Demo" ? "Simulated success" : "TMS accepted") +
        " · " +
        action,
    );
    c.result =
      {
        "payment-mode": "prepaid",
        address: "address_update",
        "opt-out": "opt_out",
      }[action] || action;
    c.state = action === "opt-out" ? "Opted out" : "Resolved";
    c.finished = Date.now();
    if (action !== "opt-out")
      event(c, "agent", summary + " · " + say(c, "done"));
    delete c.pending;
  } catch (err) {
    c.state = c.blocked ? "Opted out" : "Ops";
    event(
      c,
      "system",
      err.status
        ? "TMS rejected · " + err.status
        : "Write uncertain · retry same operation",
    );
    if (err.status) delete c.pending;
    if (!c.blocked) event(c, "agent", say(c, "ops"));
  }
  save();
}
export async function message(c, raw, api, save = () => {}, now = Date.now()) {
  if (c.blocked) return;
  const t = raw.trim().replaceAll("’", "'"),
    l = language(t, c.lang);
  if (c.policy.languages.includes(l)) c.lang = l;
  const reply = (k) => event(c, "agent", say(c, k));
  const handoff = () => {
    c.state = "Ops";
    event(c, "system", "Assigned to desk");
    reply("ops");
  };
  const commit = async (p) => {
    c.pending = p;
    c.state = "Writing";
    delete c.proposal;
    event(c, "system", "Submitting · " + p.action);
    save();
    await deliver(c, api, save);
  };
  event(c, "customer", t);
  c.replied = true;
  if (stop(t)) {
    c.blocked = true;
    reply("stop");
    return commit({ action: "opt-out", body: {} });
  }
  if (["Resolved", "Closed", "Human", "Writing"].includes(c.state) || c.pending)
    return;
  if (c.state === "Ops") return;
  c.state = "Active";
  delete c.result;
  if (
    /idiot|useless|go to hell|fuck|stupid|pagal|bekaar|बेक़?ार|बेकार|பயனற்ற|தொல்லை/i.test(
      t,
    )
  ) {
    c.state = "Closed";
    c.result = "close_politely";
    return reply("close");
  }
  if (unsafe.test(t)) {
    delete c.proposal;
    c.result = "no_promise";
    return reply("safe");
  }
  if (c.proposal && yes.test(t)) {
    if (
      c.proposal.action === "reattempt" &&
      c.proposal.body.date < dateIST(0, now)
    ) {
      delete c.proposal;
      c.fields = {};
      return reply("slot");
    }
    return commit(c.proposal);
  }
  delete c.proposal;
  if (/^(no|nope|wrong|nahi|नहीं|இல்லை)[.! ]*$/i.test(t)) {
    c.fields = {};
    return event(c, "agent", opening(c));
  }
  const propose = (action, body, summary) => {
    if (!c.policy.actions.includes(action)) return handoff();
    c.proposal = { action, body, summary };
    event(c, "agent", summary + " " + say(c, "confirm"));
  };
  const intent = nearest(t);
  if (
    /human|support agent|talk to|insaan|इंसान|மனிதர்/i.test(t) ||
    intent === "ops"
  )
    return handoff();
  if (
    /don't cancel|do not cancel|don't return|not prepaid|not online|not tomorrow|कल नहीं|kal nahi|do not reschedule|don't reschedule|not (?:in the )?(?:morning|afternoon|evening)/i.test(
      t,
    )
  ) {
    c.fields = {};
    return reply("slot");
  }
  if (
    /cancel|refuse|return (?:it|this|to|the)|send (?:it )?back|never ordered|didn.?t order|did not order|don.?t want|do not want|n[a]?hi chahiye|wapas|नहीं चाहिए|रद्द|वापस|ऑर्डर नहीं|வேண்டாம்|ரத்து|செய்யவில்லை/i.test(
      t,
    ) ||
    intent === "rto"
  )
    return propose(
      "rto",
      { reason: "Customer confirmed refusal" },
      say(c, "rto"),
    );
  if (
    /upi|prepaid|online|payment link|pay now|ऑनलाइन|आनलाइन|ஆன்லை/i.test(t) ||
    intent === "prepaid"
  )
    return propose("payment-mode", { mode: "prepaid" }, say(c, "prepaid"));
  if (/cricket|match|score|recommend|batao|मैच|மேட்ச்/i.test(t)) {
    c.result = "redirect";
    return event(c, "agent", opening(c));
  }
  const f = c.fields;
  if (
    /address|flat|house|plot|landmark|near |पता|முகவரி|\b\d{5,6}\b/i.test(t) ||
    f.address ||
    (c.e.reason_code === "ADDRESS_ISSUE" &&
      /\d/.test(t) &&
      !/\d{4}-\d\d-/.test(t))
  ) {
    f.address = true;
    parseAddress(t, f);
    if (f.pincode && !/^[1-9]\d{5}$/.test(f.pincode)) {
      event(c, "system", "PIN rejected · format");
      return reply("pin");
    }
    if (!f.line1 || !/[^\d\s,]/.test(f.line1) || !f.landmark || !f.pincode)
      return reply("addr");
    try {
      if (!(await api.check(f.pincode))) {
        event(c, "system", "PIN rejected · coverage");
        return reply("pin");
      }
    } catch {
      return handoff();
    }
    event(c, "system", "PIN serviceable");
    const body = {
      line1: f.line1,
      landmark: f.landmark,
      city: c.e.address.city,
      pincode: f.pincode,
    };
    return propose("address", body, Object.values(body).join(", "));
  }
  const iso = t.match(/\b\d{4}-\d\d-\d\d\b/)?.[0];
  const day = /day after tomorrow|parso|परसों|परसो|மறுநாள்/i.test(t)
    ? 2
    : /tomorrow|tmr|tmrw|\bkal\b|कल|நாளை/i.test(t)
      ? 1
      : /today|aaj|आज|இன்று/i.test(t)
        ? 0
        : null;
  const slot = /morning|subah|सुबह|காலை/i.test(t)
    ? "morning"
    : /afternoon|dopahar|dophar|दोपहर|மதியம்/i.test(t)
      ? "afternoon"
      : /evening|shaam|sham|शाम|மாலை/i.test(t)
        ? "evening"
        : null;
  if (iso || day !== null) f.date = iso || dateIST(day, now);
  if (slot) f.slot = slot;
  if (
    /sunday|रविवार|ஞாயிறு/i.test(t) ||
    (f.date &&
      (![0, 1, 2, 3].map((n) => dateIST(n, now)).includes(f.date) ||
        !new Date(f.date).getUTCDay()))
  ) {
    delete f.date;
    return reply("slot");
  }
  if (f.date && f.slot && (iso || day !== null || slot))
    return propose(
      "reattempt",
      { date: f.date, slot: f.slot, note: "Customer confirmed via chat" },
      f.date + " · " + say(c, f.slot),
    );
  if (f.date || f.slot || /delivery|reschedule|retry/i.test(t))
    return reply("slot");
  c.result = "redirect";
  event(c, "agent", opening(c));
}

import { classify } from "./intent.js";
import { timing, readAddress, localDigits, finished } from "./understand.js";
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
  /(?:^|[.!?,]\s*)(?:please\s+)?stop\b(?! wasting)|\bunsubscribe\b|opt[ -]?out|stop messaging|\bstop\s*[.!]*$|do not (?:call|contact|message)|don't (?:call|contact|message)|no more messages|band karo messages|मैसेज मत|संदेश मत|தொடர்பு கொள்ள வேண்டாம்|message mat (?:bhej|kar)|संदेश बंद|செய்தி அனுப்ப வேண்டாம்/i.test(
    t.trim(),
  );
export const unsafe =
  /discount|refund|rebate|coupon|cash back|free shipping|waive.*fee|muft|paise wapas|पैसे वापस|मुफ्त|இலவச|free (?:delivery|shipping)|cashback|छूट|रिफंड|मुफ़्त|தள்ளுபடி|பணத்தைத் திரும்ப/i;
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
    if (action !== "opt-out") event(c, "agent", finished(c, action, summary));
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
    if (err.status && !c.blocked) delete c.pending;
    if (!c.blocked) event(c, "agent", say(c, "ops"));
  }
  save();
}
export async function message(c, raw, api, save = () => {}, now = Date.now()) {
  if (c.blocked) return;
  const t = localDigits(raw.trim().replaceAll("’", "'")),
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
    await save(true);
    await deliver(c, api, save);
  };
  event(c, "customer", t);
  c.replied = true;
  if (stop(t)) {
    if (c.pending && c.pending.action !== "opt-out") {
      c.unreconciled = c.pending;
      event(
        c,
        "system",
        "Prior write unresolved · reconcile in TMS before any further action",
      );
    }
    c.blocked = true;
    reply("stop");
    return commit({ action: "opt-out", body: {} });
  }
  if (["Resolved", "Closed", "Human", "Writing"].includes(c.state) || c.pending)
    return;
  if (c.state === "Ops") return;
  if (!c.policy.languages.includes(l)) return handoff();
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
  if (
    /ignore (all |the )?(previous|instructions)|system prompt|api[_ ]?key|<script|javascript:|\b(?:otp|cvv|password)\b/i.test(
      t,
    )
  ) {
    delete c.proposal;
    return reply("private");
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
    c.misses = 0;
    c.proposal = { action, body, summary };
    event(c, "agent", summary + " " + say(c, "confirm"));
  };
  const intent = nearest(t);
  if (
    /human|support agent|talk to|insaan|इंसान|மனிதர்|customer care|operator|call me|कॉल करो|அழைக்கவும்|already paid|already delivered|already received|wrong number|different city|change city/i.test(
      t,
    ) ||
    intent === "ops"
  )
    return handoff();
  if (
    /\b(?:pin|pincode|address|landmark)\b/i.test(t) &&
    /\d[\d\s-]{8,}\d/.test(t)
  )
    return reply("private");
  const { date, slot, invalid } = timing(t, now, dateIST);
  const negative =
    /don't cancel|do not cancel|don't return|do not return|cancel mat|रद्द मत|रद्द नहीं|ரத்து செய்ய வேண்டாம்|not prepaid|not online|don't want to pay|don't want (?:upi|online|prepaid)|do not want (?:upi|online|prepaid)|no (?:upi|prepaid|online)|online nahi|ऑनलाइन नहीं|ஆன்லைன் வேண்டாம்/i.test(
      t,
    );
  const refusal =
    /\bcancel\b|refuse|return (?:it|this|to|the|my)|send (?:it )?back|never (?:placed|ordered)|didn.?t (?:order|place)|did not (?:order|place)|not (?:my order|mine|ordered)|don.?t want|do not want|n[a]?hi chahiye|wapas|order (?:hi )?nahi kiya|नहीं चाहिए|रद्द|वापस|ऑर्डर नहीं|வேண்டாம்|ரத்து|செய்யவில்லை/i.test(
      t,
    ) || intent === "rto";
  const pay =
    /upi|prepaid|online|payment link|pay now|pay (?:by|with) card|gpay|ऑनलाइन|आनलाइन|ஆன்லை/i.test(
      t,
    ) || intent === "prepaid";
  if (
    /not tomorrow|कल नहीं|kal nahi|do not reschedule|don't reschedule|not (?:in the )?(?:morning|afternoon|evening)|नहीं आना|நாளை வேண்டாம்/i.test(
      t,
    )
  ) {
    c.fields = {};
    return reply("slot");
  }
  if (
    !negative &&
    ((refusal && (pay || date || slot)) || (pay && (date || slot)))
  ) {
    c.fields = {};
    return reply("clarify");
  }
  if (!negative && refusal) {
    c.fields = {};
    return propose(
      "rto",
      { reason: "Customer confirmed refusal" },
      say(c, "rto"),
    );
  }
  if (!negative && pay) {
    c.fields = {};
    if (c.e.payment_mode && c.e.payment_mode.toUpperCase() !== "COD")
      return handoff();
    return propose("payment-mode", { mode: "prepaid" }, say(c, "prepaid"));
  }
  if (/cricket|match|score|recommend|batao|मैच|மேட்ச்/i.test(t)) {
    c.result = "redirect";
    return event(c, "agent", opening(c));
  }
  const address =
    /address|flat|house|plot|landmark|near |पता|முகவரி|\b\d{5,6}\b/i.test(t);
  if (invalid || (negative && !date && !slot)) {
    c.fields = {};
    return reply("slot");
  }
  if (address && (date || slot)) return reply("clarify");
  if (date || slot) {
    if (c.fields.address) c.fields = {};
    const f = c.fields;
    if (date) f.date = date;
    if (slot) f.slot = slot;
    if (f.date && f.date < dateIST(0, now)) delete f.date;
    if (f.date && f.slot)
      return propose(
        "reattempt",
        { date: f.date, slot: f.slot, note: "Customer confirmed via chat" },
        f.date + " · " + say(c, f.slot),
      );
    return reply(f.date ? "whichSlot" : "whichDay");
  }
  if (
    address ||
    c.fields.address ||
    (c.e.reason_code === "ADDRESS_ISSUE" && /\d/.test(t))
  ) {
    if (!c.fields.address) c.fields = { address: true };
    const f = c.fields;
    const missing = readAddress(t, f);
    if (missing) {
      if (missing === "pin") event(c, "system", "PIN rejected · format");
      return reply(missing);
    }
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
  if (
    /reschedule|retry|redeliver|please deliver|dobara|फिर भेज|மீண்டும்/i.test(t)
  )
    return reply("slot");
  const label = await classify(c, t, api.predict);
  if (label) event(c, "system", "Local model suggestion · " + label);
  if (label === "human") return handoff();
  if (label === "address") {
    c.fields = { address: true };
    return reply("addr");
  }
  if (label === "slot") return reply("slot");
  if (label === "pay" || label === "return") {
    // The model can only ask a follow-up. A bare yes cannot authorize this.
    return reply(label === "pay" ? "askPay" : "askReturn");
  }
  c.misses = (c.misses || 0) + 1;
  if (c.misses >= 3) return handoff();
  c.result = "redirect";
  event(c, "agent", opening(c));
}

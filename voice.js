// This adapter never dials a number from an NDR without an explicit
// per-shipment match against a separately configured consent list.
const copy = {
  en: [
    "en-IN",
    "Hello, this is Dellivery. We missed your delivery. Please reply to our chat to choose the next step. To opt out, send STOP in the chat.",
  ],
  hi: [
    "hi-IN",
    "नमस्ते, डेलिवरी से बोल रहे हैं। आपका पार्सल नहीं पहुँच पाया। कृपया आगे की डिलीवरी के लिए चैट में उत्तर दें। संदेश बंद करने के लिए चैट में स्टॉप अंग्रेज़ी में लिखें।",
  ],
  ta: [
    "ta-IN",
    "வணக்கம். உங்கள் பார்சலை வழங்க முடியவில்லை. அடுத்த முயற்சிக்கு டெலிவரி அரட்டையில் பதிலளிக்கவும். செய்திகள் வேண்டாம் என்றால் அரட்டையில் STOP என அனுப்பவும்.",
  ],
};
export function script(c) {
  const [lang, text] = copy[c.lang === "hinglish" ? "hi" : c.lang] || copy.en;
  return { lang, text };
}
export function eligible(c, env = process.env) {
  if (
    c.blocked ||
    c.replied ||
    c.voice ||
    !c.reminded ||
    c.result !== "no_reply" ||
    c.state !== "Ops"
  )
    return false;
  if (c.source !== "Live" || env.VOICE_MODE !== "twilio") return false;
  const phone = String(c.e.customer?.phone || "").replace(/\D/g, "");
  const to = phone.length === 10 ? "+91" + phone : "+" + phone;
  if (
    !/^\+91[6-9]\d{9}$/.test(to) ||
    !env.VOICE_CONSENT?.split(",").includes(c.e.awb + "=" + to)
  )
    return false;
  if (
    !/^AC[a-fA-F0-9]{32}$/.test(env.TWILIO_ACCOUNT_SID) ||
    !env.TWILIO_AUTH_TOKEN ||
    !/^\+[1-9]\d{7,14}$/.test(env.TWILIO_FROM)
  )
    return false;
  return to;
}
export async function callOnce(
  c,
  save,
  event,
  env = process.env,
  transport = fetch,
) {
  const to = eligible(c, env);
  if (!to) return;
  c.voice = "submitted";
  event(c, "system", "Voice request started · no automatic redial");
  save();
  const { lang, text } = script(c);
  const sid = env.TWILIO_ACCOUNT_SID;
  const voice = {
    "en-IN": "Google.en-IN-Standard-A",
    "hi-IN": "Google.hi-IN-Standard-A",
    "ta-IN": "Google.ta-IN-Standard-A",
  }[lang];
  try {
    const response = await transport(
      "https://api.twilio.com/2010-04-01/Accounts/" + sid + "/Calls.json",
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(9000),
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(sid + ":" + env.TWILIO_AUTH_TOKEN).toString("base64"),
        },
        body: new URLSearchParams({
          To: to,
          From: env.TWILIO_FROM,
          Timeout: "20",
          Twiml:
            '<Response><Say language="' +
            lang +
            '" voice="' +
            voice +
            '">' +
            text +
            "</Say><Hangup/></Response>",
        }),
      },
    );
    c.voice = response.ok
      ? "queued"
      : response.status >= 500
        ? "uncertain"
        : "rejected";
  } catch {
    c.voice = "uncertain";
  }
  event(c, "system", "Voice request · " + c.voice);
  save();
}

import { say } from "./copy.js";
const words = [
  /sunday|रविवार|ஞாயிறு/i,
  /monday|सोमवार|திங்கள்/i,
  /tuesday|मंगलवार|செவ்வாய்/i,
  /wednesday|बुधवार|புதன்/i,
  /thursday|गुरुवार|வியாழன்/i,
  /friday|शुक्रवार|வெள்ளி/i,
  /saturday|शनिवार|சனி/i,
];
export function timing(t, now, dateIST) {
  const today = new Date(dateIST(0, now)).getUTCDay();
  const dates = new Set(t.match(/\b\d{4}-\d\d-\d\d\b/g) || []);
  words.forEach((re, i) => {
    if (re.test(t)) dates.add(dateIST((i + 7 - today) % 7, now));
  });
  const clean = t.replace(
    /day after tomorrow|parso[n]?|परसों|परसो|நாளை\s*மறுநாள்|மறுநாள்|naalai marunaal/gi,
    () => {
      dates.add(dateIST(2, now));
      return " ";
    },
  );
  if (/tomorr?ow|tomm?orow|\btmrw?\b|\bkal\b|कल|நாளை|naalai/i.test(clean))
    dates.add(dateIST(1, now));
  if (/today|aaj|आज|இன்று|innaiku/i.test(clean)) dates.add(dateIST(0, now));
  if (/in (?:three|3) days|3 din baad|तीन दिन बाद|மூன்று நாட்களில்/i.test(t))
    dates.add(dateIST(3, now));
  const slots = [];
  if (/morning|subah|savere|सुबह|सवेरे|காலை|kaalai/i.test(t))
    slots.push("morning");
  if (/afternoon|dopahar|dophar|dupehar|दोपहर|மதியம்|mathiyam/i.test(t))
    slots.push("afternoon");
  if (/evening|shaam|sham|शाम|மாலை|maalai/i.test(t)) slots.push("evening");
  const date = [...dates][0];
  const invalid =
    dates.size > 1 ||
    slots.length > 1 ||
    /next week|अगले हफ्ते|அடுத்த வாரம்|\bnext (mon|tue|wed|thu|fri|sat|sun)|\b(?:after|before|at|by)\s*\d|\b\d{1,2}\s*(?:am|pm|baje)\b|बजे|மணி/i.test(
      t,
    ) ||
    (date &&
      (![0, 1, 2, 3].map((n) => dateIST(n, now)).includes(date) ||
        !new Date(date).getUTCDay()));
  return { date, slot: slots[0], invalid };
}
export function localDigits(t) {
  return t.replace(/[०-९௦-௯]/g, (x) =>
    String(x.charCodeAt(0) - (x < "௦" ? 0x966 : 0xbe6)),
  );
}
export function readAddress(raw, f) {
  let s = raw.replace(/\b([1-9]\d\d)\s+(\d{3})\b/, "$1$2");
  const numbers = s.match(/\b\d{5,}\b/g) || [];
  if (
    numbers.length > 1 ||
    numbers.some((n) => n.length >= 9) ||
    /@|https?:\/\//i.test(s)
  )
    return "private";
  const pin =
    numbers[0] ||
    s.match(/(?:pin(?:\s*code)?|पिनकोड|பின்கோடு)\s*[:=-]?\s*(\d+)/i)?.[1];
  if (pin) {
    f.pincode = pin;
    s = s.replace(
      new RegExp(
        "(?:pin(?:\\s*code)?|पिनकोड|பின்கோடு)?\\s*[:=-]?\\s*" + pin + "\\b",
        "i",
      ),
      " ",
    );
  }
  s = s
    .replace(
      /^.*(?:[।.] +|full address:\s*|address is\s+|it is\s+|address:\s*)/i,
      "",
    )
    .replace(/^[,\s]+|[,\s.]+$/g, "");
  const landmark =
    s.match(
      /^(.*?)(?:,\s*|\s+|^)(?:near(?:by)?|landmark|opposite|beside|next to|लैंडमार्क|अगले|அடையாளம்)\s*[:=-]?\s*(.+)$/i,
    ) || s.match(/^(?:(.*),\s*)?([^,]+?)\s*(?:ke paas|के पास|அருகில்)$/i);
  if (landmark) {
    f.landmark = landmark[2].trim().replace(/[,.]+$/, "");
    s = landmark[1] || "";
  }
  if (/\d/.test(s)) f.line1 = s.replace(/[, ]+$/, "");
  else if (
    s &&
    !pin &&
    !landmark &&
    f.line1 &&
    /^(?:(?:flat|house|plot|no|door)\s*)?[\da-z-]{1,5}$/i.test(f.line1)
  )
    f.line1 += ", " + s;
  else if (
    s &&
    !pin &&
    !landmark &&
    f.line1 &&
    !f.landmark &&
    !/address|wrong|change/i.test(s)
  )
    f.landmark = s;
  if (f.pincode && !/^[1-9]\d{5}$/.test(f.pincode)) return "pin";
  if (
    !f.line1 ||
    !/\d/.test(f.line1) ||
    !/[^\d\s,]/.test(f.line1) ||
    /^(flat|house|plot|no|door)\s*[\da-z-]+$/i.test(f.line1)
  )
    return "addr";
  if (!f.landmark) return "landmark";
  if (!f.pincode) return "needPin";
}
export function finished(c, action, summary) {
  if (action === "payment-mode") return say(c, "paymentDone");
  if (action === "rto") return say(c, "returnDone");
  return summary + " · " + say(c, "done");
}

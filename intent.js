import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Only vocabulary from this fixed list can reach inference. Never include raw
// chat history, names, addresses, phone numbers, PINs, order IDs or model prose.
const words = new Set(
  "i am was we my me could can would please you this it the a to on for with at another have want need no not do did don t take accept parcel order item purchase back return send keep anymore refuse reject decline changed mind yours wrong ordered mine belongs someone else family brother father mother recipient delivery bring come try again later redeliver retry deliver postpone rebook next week day time home away available office out busy holiday gone missed courier gate place cash wallet card credit debit bank qr scan digital digitally gpay transfer pay paying payments instead advance electronic link change new correct details location moved shift building apartment directions update team person somebody real someone staff help call complain complaint talk speak connect manager representative customer service executive support agent connect operator parcel cancel schedule shift change payment method mode collect buy money already got received bought waiting too late issue different reschedule online slot address never sent doorstep mujhe bhai paise cash nahi hai wapas lena tha ghar mein baad bhejo se baat karni kisi karo kal चाहिए नहीं भेजो वापस பணம் இல்லை வேண்டும்".split(
    " ",
  ),
);
export function features(c, t) {
  const tokens =
    t
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{M}]+/gu) || [];
  const safe = tokens.filter((w) => words.has(w)).slice(0, 32);
  if (safe.length < 2 || tokens.length > 64) return null;
  return safe.join(" ");
}
const modelPath = fileURLToPath(
  new URL("./data/ai/relay.gguf", import.meta.url),
);
export const installed = () =>
  existsSync(modelPath) &&
  existsSync(
    new URL(
      "./data/ai/node_modules/node-llama-cpp/dist/index.js",
      import.meta.url,
    ),
  ) &&
  process.env.LOCAL_AI !== "0";
let engine,
  queue = Promise.resolve();
async function init() {
  const { getLlama, LlamaChatSession } = await import(
    "./data/ai/node_modules/node-llama-cpp/dist/index.js"
  );
  const llama = await getLlama({
    gpu: false,
    logLevel: "disabled",
    build: "never",
  });
  const model = await llama.loadModel({ modelPath });
  const context = await model.createContext({ contextSize: 1024, threads: 3 });
  const grammar = await llama.createGrammar({
    grammar:
      'root ::= "pay" | "return" | "slot" | "address" | "human" | "other"',
  });
  const sequence = context.getSequence();
  return async (text) => {
    const session = new LlamaChatSession({
      contextSequence: sequence,
      systemPrompt:
        "Classify delivery intent. Reply with one word. pay = electronic payment, return = refuses parcel, slot = deliver later, address = fix location, human = wants staff, other = unclear.",
    });
    try {
      return (
        await session.prompt(text, {
          grammar,
          temperature: 0,
          maxTokens: 6,
          signal: AbortSignal.timeout(8000),
        })
      ).trim();
    } finally {
      session.dispose();
      await sequence.clearHistory();
    }
  };
}
export async function classify(c, t, predict) {
  const text = features(c, t);
  if (!text || (!predict && !installed())) return null;
  const job = async () => {
    const run = predict || (await (engine ??= init()));
    const label = await run(text);
    return ["pay", "return", "slot", "address", "human", "other"].includes(
      label,
    )
      ? label
      : null;
  };
  const result = queue.then(job).catch(() => {
    if (!predict) engine = undefined;
    return null;
  });
  queue = result.then(() => {});
  return result;
}

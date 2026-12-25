import { existsSync } from "node:fs";
const env = process.env;
env.HOST = "127.0.0.1";
env.PORT = env.PORT || "3176";
env.TMS_API_KEY = "";
env.ENABLE_EVAL = "0";
env.VOICE_MODE = "off";
env.NODE_ENV = "development";
env.PILOT_FILE =
  ["data/pack/ndr_events.jsonl", "../../work/pack/ndr_events.jsonl"].find((f) =>
    existsSync(f),
  ) || "";
env.DATA_DIR =
  env.PORT === "3177"
    ? "data/vscode"
    : env.PILOT_FILE
      ? "data/review"
      : "data/examples";
console.log(
  env.PILOT_FILE
    ? "Using the pilot pack · simulated writes"
    : "Using five examples · simulated writes",
);
await import("./server.js");

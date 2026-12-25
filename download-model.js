import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, open, rename, stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
const curl = promisify(execFile);
const url =
  "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf";
const file = "data/ai/relay.gguf",
  size = 491400032,
  chunk = 2 * 1024 * 1024;
const expected =
  "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db";
async function verify(path) {
  const h = createHash("sha256");
  for await (const b of createReadStream(path)) h.update(b);
  if (h.digest("hex") !== expected)
    throw Error(
      "Model checksum mismatch. Move the partial download out of data/ai and restart setup.",
    );
}
if (await stat(file).catch(() => null)) {
  await verify(file);
  process.exit(0);
}
await mkdir("data/ai",{recursive:true});
const tmp = file + ".download";
const out = await open(tmp, (await stat(tmp).catch(() => null)) ? "r+" : "w+");
let cursor = 0,
  done = 0;
const missing = [];
async function worker() {
  while (cursor < size) {
    const start = cursor,
      end = Math.min(start + chunk, size) - 1;
    cursor += chunk;
    const last = Buffer.alloc(4096);
    await out.read(last, 0, last.length, end + 1 - last.length);
    if (!last.some(Boolean)) {
      let at = start;
      for (let n = 0; n < 12 && at <= end; n++) {
        let bytes;
        try {
          const result = await curl(
            process.platform === "win32" ? "curl.exe" : "curl",
            ["-fsSL", "--max-time", "80", "-r", at + "-" + end, url],
            { encoding: "buffer", maxBuffer: chunk + 10, windowsHide: true },
          );
          bytes = result.stdout;
        } catch (e) {
          bytes = e.code === 28 ? e.stdout : null;
        }
        if (!bytes?.length || bytes.length > end - at + 1) {
          await wait(900 + n * 550);
          continue;
        }
        await out.write(bytes, 0, bytes.length, at);
        at += bytes.length;
      }
      if (at <= end) {
        missing.push(start);
        continue;
      }
    }
    done += end - start + 1;
    if (Math.floor(done / chunk) % 10 === 0)
      console.log(Math.round((100 * done) / size) + "% downloaded");
  }
}
try {
  await Promise.all(Array.from({ length: 6 }, worker));
} finally {
  await out.close();
}
if (missing.length)
  throw Error("Network incomplete. Run setup again to resume.");
await verify(tmp);
await rename(tmp, file);

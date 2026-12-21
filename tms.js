import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
export const hash = (s) => createHash("sha256").update(s).digest("hex");
const windows = new Map();
export function client(key, transport = fetch, wait = sleep, audit = () => {}) {
  const tenant = hash(key);
  if (!windows.has(tenant)) windows.set(tenant, { times: [], until: 0 });
  const bucket = windows.get(tenant);
  async function reserve() {
    for (;;) {
      const now = Date.now();
      bucket.times = bucket.times.filter((t) => now - t < 60000);
      const delay =
        Math.max(
          bucket.until,
          bucket.times.length >= 30 ? bucket.times[0] + 60010 : 0,
        ) - now;
      if (delay <= 0) {
        bucket.times.push(now);
        return;
      }
      await wait(delay);
    }
  }
  async function request(path, body, id) {
    for (let n = 0; n < 6; n++) {
      await reserve();
      let r;
      try {
        r = await transport(
          "https://d2fx6o52qv8n2b.cloudfront.net/v1/" + path,
          {
            method: body ? "POST" : "GET",
            redirect: "error",
            signal: AbortSignal.timeout(10000),
            headers: {
              Authorization: "Bearer " + key,
              "Content-Type": "application/json",
              ...(id ? { "Idempotency-Key": id } : {}),
            },
            body: body ? JSON.stringify(body) : undefined,
          },
        );
        if (r.ok) return r.status === 204 ? {} : await r.json();
      } catch {
        r = null;
      }
      audit(
        "TMS " + (r?.status || "connection lost") + " · attempt " + (n + 1),
      );
      if (r && r.status < 500 && ![408, 429].includes(r.status))
        throw Object.assign(Error("TMS rejected"), { status: r.status });
      if (r?.status === 429)
        bucket.until =
          Date.now() + 1000 * (Number(r.headers.get("retry-after")) || 60);
      if (n < 5) await wait(300 * 2 ** n + Math.random() * 250);
    }
    throw Error("TMS unavailable");
  }
  return {
    async find(awb) {
      return (await request("ndr?awb=" + encodeURIComponent(awb))).data.find(
        (e) => e.awb === awb,
      );
    },
    async *pages() {
      let p = 1;
      while (p) {
        const page = await request("ndr?status=open&per_page=50&page=" + p);
        yield page.data;
        p = page.next_page;
      }
    },
    async check(pin) {
      return (await request("pincodes/" + pin)).serviceable === true;
    },
    write(e, action, body) {
      return request(
        "shipments/" + encodeURIComponent(e.awb) + "/" + action,
        body,
        hash(JSON.stringify([tenant, e.ndr_id, e.awb, action, body])),
      );
    },
    shipment: (awb) => request("shipments/" + encodeURIComponent(awb)),
  };
}

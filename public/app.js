const $ = (id) => document.getElementById(id);
const labels = {
  CUSTOMER_NOT_REACHABLE: "Unreachable",
  ADDRESS_ISSUE: "Address issue",
  COD_NOT_READY: "Cash unavailable",
  CUSTOMER_REFUSED: "Refused",
  FUTURE_DELIVERY_REQUESTED: "Later delivery",
};
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const time = (t) =>
  new Date(t).toLocaleString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
let id,
  rows = [],
  view = "chat",
  page = 0,
  signature = "",
  token = sessionStorage.token || "",
  busy = false;
for (const [i, [k, v]] of Object.entries(labels).entries()) {
  $("reason").add(new Option(v, k));
  $("kind").add(new Option(v, i));
}
for (const s of [
  "Waiting",
  "Active",
  "Human",
  "Ops",
  "Resolved",
  "Closed",
  "Opted out",
  "Writing",
])
  $("status").add(new Option(s, s));
async function api(path, body) {
  const r = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) {
    token = prompt("Enter the desk access token") || "";
    if (token) {
      sessionStorage.token = token;
      return api(path, body);
    }
    clearInterval(timer);
  }
  if (!r.ok) throw Error("Action unavailable. Check access or message policy.");
  return r.json();
}
function list() {
  const group = rows.filter(
    (c) => !$("source").value || c.source === $("source").value,
  );
  const resolved = group.filter((c) => c.state === "Resolved"),
    rescued = resolved.filter((c) => c.result !== "rto").length;
  const durations = resolved
      .map((c) => c.finished - c.created)
      .sort((a, b) => a - b),
    mid = Math.floor(durations.length / 2);
  const median = durations.length
    ? Math.round(
        (durations[mid] + durations[Math.floor((durations.length - 1) / 2)]) /
          2000,
      )
    : null;
  const stats = {
    Contacted: group.filter((c) => c.contacted).length,
    Resolved: resolved.length,
    Rescued: ((100 * rescued) / (group.length || 1)).toFixed(1) + "%",
    "Median resolution":
      median === null
        ? "—"
        : median < 60
          ? median + "s"
          : Math.round(median / 60) + "m",
    "Needs desk": group.filter((c) => ["Ops", "Human"].includes(c.state))
      .length,
  };
  $("stats").innerHTML = Object.entries(stats)
    .map(([k, v]) => "<div>" + k + "<b>" + v + "</b></div>")
    .join("");
  $("foot").textContent =
    rescued +
    " rescue actions / " +
    group.length +
    " shipments • Estimated ₹" +
    (rescued
      ? ((group.reduce((n, c) => n + c.sent, 0) * 0.5) / rescued).toFixed(2)
      : "—") +
    " per rescue at ₹0.50/message • Times in IST";
  const data = group.filter(
    (c) =>
      (c.awb + " " + c.brand)
        .toLowerCase()
        .includes($("search").value.toLowerCase()) &&
      (!$("status").value || c.state === $("status").value) &&
      (!$("reason").value || c.reason === $("reason").value),
  );
  const pages = Math.max(1, Math.ceil(data.length / 40));
  page = Math.min(page, pages - 1);
  $("prev").disabled = !page;
  $("next").disabled = page >= pages - 1;
  $("page").textContent = page + 1 + " / " + pages;
  $("count").textContent = data.length;
  const part = data.slice(page * 40, page * 40 + 40);
  if (!part.some((c) => c.id === id)) id = part[0]?.id;
  $("list").innerHTML =
    part
      .map(
        (c) =>
          '<button class="item ' +
          (c.id === id ? "selected" : "") +
          '" data-id="' +
          c.id +
          '"><div><b>' +
          esc(c.brand) +
          " · " +
          esc(c.awb) +
          '</b><span class="badge ' +
          c.state +
          '">' +
          c.state +
          "</span></div><div>" +
          esc(labels[c.reason] || c.reason) +
          "<small>" +
          c.source +
          " · " +
          esc(c.lang) +
          "</small></div></button>",
      )
      .join("") || '<p class="system">No shipments match</p>';
}
async function detail() {
  const active = id;
  if (!id) {
    $("head").textContent = "Select a shipment or start a demo";
    $("feed").textContent = "";
    $("compose").hidden = true;
    signature = "";
    return;
  }
  const c = await api("conversations/" + id);
  if (active !== id) return;
  const sig = JSON.stringify(c) + view;
  if (sig === signature) return;
  if (!signature.startsWith('{"id":"' + id)) $("text").value = "";
  signature = sig;
  const phone = view === "customer",
    human = c.state === "Human",
    closed = ["Closed", "Opted out", "Resolved", "Writing"].includes(c.state);
  const action = c.pending ? "retry" : human ? "release" : "takeover";
  $("head").innerHTML =
    "<div><h2>" +
    esc(phone ? "Dellivery · " + c.brand : c.brand + " / " + c.awb) +
    "</h2><span>" +
    esc(labels[c.reason]) +
    " · " +
    c.source +
    " · " +
    c.state +
    "</span></div>" +
    (!phone && (!closed || c.pending)
      ? '<button id="act">' +
        {
          retry: "Retry write",
          release: "Resume agent",
          takeover: "Take over",
        }[action] +
        "</button>"
      : "");
  if (phone && !closed) {
    const link = document.createElement("a");
    link.href = "/#chat/" + c.id + "/" + c.channel;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Open separate chat ↗";
    $("head").append(link);
  }
  if ($("act")) $("act").onclick = () => submit(action, {});
  for (const v of ["chat", "timeline", "customer"])
    $(v).className = view === v ? "on" : "";
  $("feed").className = phone ? "phone" : "";
  const history = c.history.filter(
    (h) => h.who !== "system" || view === "timeline",
  );
  $("feed").innerHTML =
    (view === "timeline" && c.attempted
      ? '<div class="system">Delivery failed · ' + time(c.attempted) + "</div>"
      : "") +
    history
      .map((h) =>
        h.who === "system"
          ? '<div class="system">' + time(h.at) + " · " + esc(h.text) + "</div>"
          : '<div class="bubble ' +
            ((h.who === "customer") === phone ? "mine" : "") +
            '"><small>' +
            { customer: "Customer", agent: "Rescue", ops: "Desk" }[h.who] +
            " · " +
            time(h.at) +
            "</small>" +
            esc(h.text) +
            "</div>",
      )
      .join("");
  $("feed").scrollTop = $("feed").scrollHeight;
  $("compose").style.display =
    view === "timeline" || closed || (!phone && !human) ? "none" : "flex";
  $("compose").hidden = false;
  $("text").placeholder = phone
    ? "Reply as the customer…"
    : "Send as the desk…";
}
async function refresh() {
  try {
    rows = await api("list");
    list();
    await detail();
    $("live").textContent = "● Connected";
  } catch {
    $("live").textContent = "Disconnected";
  }
}
async function submit(action, body) {
  if (busy) return;
  busy = true;
  try {
    await api("conversations/" + id + "/" + action, body);
    $("text").value = "";
    await refresh();
  } catch (e) {
    alert(e.message);
  } finally {
    busy = false;
  }
}
$("compose").onsubmit = (e) => {
  e.preventDefault();
  if ($("text").value.trim())
    submit(view === "customer" ? "messages" : "reply", {
      text: $("text").value,
    });
};
$("list").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) {
    id = b.dataset.id;
    list();
    detail();
  }
};
for (const v of ["chat", "timeline", "customer"])
  $(v).onclick = () => {
    view = v;
    detail();
  };
for (const k of ["search", "status", "reason", "source"])
  $(k).oninput = () => {
    page = 0;
    list();
    detail();
  };
$("prev").onclick = () => {
  page--;
  list();
  detail();
};
$("next").onclick = () => {
  page++;
  list();
  detail();
};
$("new").onclick = () => $("modal").showModal();
$("cancel").onclick = () => $("modal").close();
$("create").onclick = async () => {
  id = (await api("demo", { index: Number($("kind").value) })).id;
  view = "customer";
  page = 0;
  for (const k of ["search", "status", "reason", "source"]) $(k).value = "";
  $("modal").close();
  await refresh();
};
let timer;
if (location.hash.startsWith("#chat/")) {
  const [, cid, access] = location.hash.split("/");
  document.body.className = "standalone";
  document.querySelector("header").textContent = "Dellivery · Delivery support";
  $("feed").className = "phone";
  $("text").placeholder = "Message…";
  async function reloadChat(text) {
    const r = await fetch("/api/chat/" + encodeURIComponent(cid), {
      method: text ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + access,
        "Content-Type": "application/json",
      },
      body: text ? JSON.stringify({ text }) : undefined,
    });
    if (!r.ok) {
      $("head").textContent = "This chat is unavailable";
      $("compose").style.display = "none";
      return;
    }
    const data = await r.json();
    $("head").textContent =
      data.brand + (data.closed ? " · Chat closed" : " · Delivery assistance");
    $("compose").style.display = data.closed ? "none" : "flex";
    if (signature === JSON.stringify(data)) return;
    signature = JSON.stringify(data);
    $("feed").innerHTML = data.history
      .map(
        (h) =>
          '<div class="bubble ' +
          (h.who === "customer" ? "mine" : "") +
          '">' +
          esc(h.text) +
          "<small>" +
          time(h.at) +
          "</small></div>",
      )
      .join("");
    $("feed").scrollTop = $("feed").scrollHeight;
  }
  $("compose").onsubmit = async (e) => {
    e.preventDefault();
    if (!busy && $("text").value.trim()) {
      busy = true;
      try {
        await reloadChat($("text").value);
        $("text").value = "";
      } finally {
        busy = false;
      }
    }
  };
  timer = setInterval(() => {
    if (!busy) reloadChat();
  }, 4000);
  reloadChat();
} else {
  timer = setInterval(refresh, 4000);
  refresh();
}

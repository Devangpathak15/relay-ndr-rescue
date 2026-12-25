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
const hosted=document.body.dataset.hosted==="true";
const guest=hosted&&!token&&!location.hash.startsWith("#chat/");
const sandbox=guest?import("/demo/practice.js"):null;
if(guest){
  view="customer";
  $("source").hidden=true;
  $("live").textContent="Public demo";
  $("title").textContent="Rescue desk";
}
if(hosted&&!location.hash.startsWith("#chat/")){
  $("access").hidden=false;
  $("access").textContent=guest?"Ops login":"Sign out";
  $("access").onclick=()=>{
    if(!guest){sessionStorage.removeItem("token");location.reload();return}
    $("login").showModal();
  };
  $("dismiss").onclick=()=>$("login").close();
  $("login").onclose=()=>{$("secret").value="";$("authError").textContent=""};
  $("loginForm").onsubmit=async e=>{
    e.preventDefault();
    const value=$("secret").value.trim();
    $("authError").textContent="Checking access…";
    try{
      const r=await fetch("/api/list",{headers:{Authorization:"Bearer "+value}});
      if(!$("login").open)return;
      if(!r.ok){$("authError").textContent=r.status===401?"Invalid token. Check and try again.":"Desk temporarily unavailable.";return}
      sessionStorage.token=value;location.reload();
    }catch{$("authError").textContent="Connection failed. Try again."}
  };
}
async function api(path, body) {
  if(guest)return (await sandbox).practice(path,body);
  const r = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) {
    if(hosted){sessionStorage.removeItem("token");location.reload();throw Error("Sign in again")}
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

const icons = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  chart: "M4 20V10m8 10V4m8 16v-7",
  plus: "M12 5v14M5 12h14",
  left: "m15 5-7 7 7 7",
  right: "m9 5 7 7-7 7",
  chat: "M21 13a8 8 0 0 1-8 7H9l-6 2 1.5-5A9 9 0 1 1 21 13ZM8 10h8m-8 4h5",
  time: "M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9M12 7v5l3 2",
  phone: "M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M11 18h2",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  filter: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zm6 10h4v4h-4z",
  send: "M21 3 3 10l8 3 3 8zM11 13 21 3",
  check: "M21 12a9 9 0 1 1-5-8M8 11l4 4 9-10",
  box: "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4l9 5",
  ops: "M3 15v-4a9 9 0 0 1 18 0v6q0 4-7 4M3 11h4v6H3zM17 11h4v6h-4z",
  spark: "M10 3q0 9 9 9-9 0-9 9 0-9-8-9 8 0 8-9ZM19 2v6m-3-3h6",
};
const icon = (k) =>
  '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  icons[k] +
  '"/></svg>';
for (const el of document.querySelectorAll("[data-icon]"))
  el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
const fmt = (n) => n.toLocaleString("en-IN");
const languages = {
  hi: "Hindi",
  ta: "Tamil",
  en: "English",
  hinglish: "Hinglish",
};
const badge = (c) =>
  '<span class="badge ' + c.state + '">' + esc(c.state) + "</span>";
function avatar(c) {
  const n = Array.from(c.brand).reduce((a, b) => a + b.charCodeAt(0), 0);
  return (
    '<span class="avatar tone' +
    (n % 5) +
    '">' +
    esc(c.brand.slice(0, 2).toUpperCase()) +
    "</span>"
  );
}

let queue = "",
  reporting = false;
function scenario(n) {
  const rate = Number($("rate").value),
    cost = Number($("freight").value);
  $("rateValue").textContent = rate + "%";
  $("freightValue").textContent = "₹" + cost;
  const avoided = Math.round((n * rate) / 100);
  $("savings").textContent = "₹" + fmt(avoided * cost);
  $("scenarioDetails").textContent =
    fmt(avoided) + " fewer returns across " + fmt(n) + " shipments";
}
for (const el of ["rate", "freight"])
  $(el).oninput = () =>
    scenario(
      rows.filter((c) => !$("source").value || c.source === $("source").value)
        .length,
    );
function revealThread() {
  if (matchMedia("(max-width:740px)").matches)
    $("thread").scrollIntoView({ block: "start" });
}

const matches = (c) =>
  !queue ||
  (queue === "active" && ["Waiting", "Active", "Writing"].includes(c.state)) ||
  (queue === "desk" && ["Ops", "Human"].includes(c.state)) ||
  (queue === "done" && c.state === "Resolved");
function breakdown(group, key, title, names) {
  const counts = {};
  for (const c of group) counts[c[key]] = (counts[c[key]] || 0) + 1;
  return (
    "<section><h2>" +
    title +
    "</h2>" +
    Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([value, count], i) => {
        const pct = (100 * count) / group.length;
        return (
          '<button class="bar tone' +
          (i % 5) +
          '" data-key="' +
          key +
          '" data-value="' +
          esc(value) +
          '"><span>' +
          esc(names[value] || value) +
          "</span><b>" +
          fmt(count) +
          " · " +
          pct.toFixed(1) +
          '% ↗</b><meter min="0" max="100" value="' +
          pct +
          '"></meter></button>'
        );
      })
      .join("") +
    "</section>"
  );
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

  const countDesk = stats["Needs desk"];
  $("summary").textContent = reporting
    ? "Select a bar to inspect the matching shipments."
    : fmt(group.length) +
      " shipments  ·  " +
      fmt(countDesk) +
      " for desk review  ·  " +
      ($("source").value ||
        (group.every((c) => c.source === "Demo")
          ? "Demo data"
          : "All sources"));
  $("stats").innerHTML = Object.entries(stats)
    .map(
      ([k, v], i) =>
        '<div class="stat tone' +
        i +
        '"><span>' +
        icon(["send", "check", "box", "time", "ops"][i]) +
        "</span><div>" +
        k +
        "<b>" +
        fmt(v) +
        "</b></div></div>",
    )
    .join("");
  if (reporting) {
    const panels =
      breakdown(group, "reason", "Why deliveries failed", labels) +
      breakdown(group, "lang", "Chat languages", languages) +
      breakdown(group, "state", "Current workload", {}) +
      '<section class="economy"><h2>Cost per rescue action</h2><strong>' +
      (rescued
        ? "₹" +
          ((group.reduce((n, c) => n + c.sent, 0) * 0.5) / rescued).toFixed(2)
        : "—") +
      "</strong><p>" +
      fmt(group.reduce((n, c) => n + c.sent, 0)) +
      " messages × ₹0.50 ÷ " +
      fmt(rescued) +
      " accepted rescue actions.</p><p>Counts scheduled attempts, address changes and prepaid switches. Final delivery requires a courier scan.</p></section>";

    if ($("panels").innerHTML !== panels) $("panels").innerHTML = panels;
    scenario(group.length);
  }
  $("foot").textContent =
    rescued +
    (rescued === 1 ? " rescue action / " : " rescue actions / ") +
    fmt(group.length) +
    " shipments • Estimated ₹" +
    (rescued
      ? ((group.reduce((n, c) => n + c.sent, 0) * 0.5) / rescued).toFixed(2)
      : "—") +
    " per rescue at ₹0.50/message • Times in IST";
  const data = group.filter(
    (c) =>
      matches(c) &&
      (!$("language").value || c.lang === $("language").value) &&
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

  $("count").textContent = fmt(data.length);
  const part = data.slice(page * 40, page * 40 + 40);
  if (!part.some((c) => c.id === id)) id = part[0]?.id;
  const html =
    part
      .map(
        (c) =>
          '<button class="item ' +
          (c.id === id ? "selected" : "") +
          '" data-id="' +
          c.id +
          '">' +
          avatar(c) +
          "<div><b>" +
          esc(c.brand) +
          "</b><small>" +
          esc(labels[c.reason] || c.reason) +
          "</small></div><div>" +
          badge(c) +
          "<small>" +
          esc(c.awb) +
          "</small></div></button>",
      )
      .join("") || '<p class="system">No matching shipments</p>';
  if ($("list").innerHTML !== html) $("list").innerHTML = html;
  $("clear").hidden =
    !["reason", "status", "search", "source", "language"].some(
      (k) => $(k).value,
    ) || !$("options").hidden;
}
async function detail() {
  const active = id;
  if (!id) {
    $("head").textContent = "Select a shipment or start a demo";
    $("feed").textContent = "";
    $("compose").hidden = true;
    $("guide").innerHTML = "";
    signature = "";
    return;
  }
  const c = await api("conversations/" + id);
  if (active !== id) return;
  const sig = JSON.stringify(c) + view;
  renderCall(view==="customer"&&!c.separate?c.call:null,c.id,c.channel,refresh); if (sig === signature) return;
  if (!signature.startsWith('{"id":"' + id)) $("text").value = "";
  signature = sig;
  const phone = view === "customer",
    human = c.state === "Human",
    closed = ["Closed", "Opted out", "Resolved", "Writing"].includes(c.state);
  const action = c.pending ? "retry" : human ? "release" : "takeover";

  $("head").innerHTML =
    avatar(c) +
    '<div class="identity"><h2>' +
    esc(c.brand) +
    " " +
    badge(c) +
    "</h2><span>" +
    esc(c.awb) +
    " · " +
    esc(languages[c.lang] || c.lang) +
    " · " +
    esc(c.source) +
    "</span></div>" +
    (!phone && (!closed || c.pending)
      ? '<button id="act">' +
        icon("ops") +
        {
          retry: "Retry write",
          release: "Resume agent",
          takeover: "Take over",
        }[action] +
        "</button>"
      : "");
  const next = c.pending
    ? "Check the TMS before retrying."
    : human
      ? "You’re replying as the desk."
      : c.state === "Ops"
        ? "Take over to help this customer."
        : closed
          ? {
              reattempt: "Reattempt scheduled",
              address_update: "Address updated",
              prepaid: "Payment link requested · payment pending",
              rto: "Return confirmed",
              opt_out: "Contact stopped",
            }[c.result] || c.state
          : c.state === "Waiting"
            ? "Waiting for the first customer reply."
            : c.proposal
              ? "Awaiting confirmation · " +
                {
                  "payment-mode": "prepaid switch",
                  address: "address correction",
                  reattempt: "delivery slot",
                  rto: "return",
                }[c.proposal]
              : "Waiting for a customer response.";
  $("guide").innerHTML =
    phone || view === "timeline"
      ? ""
      : icon(closed ? "check" : "spark") +
        "<div><b>" +
        esc(labels[c.reason]) +
        "</b> · " +
        esc(next) +
        "</div>" +
        (!closed && !human && c.source === "Demo"
          ? '<button id="try">Try a reply ↗</button>'
          : "");
  if (!phone && view === "chat" && !closed && !human) {
    $("guide").title = c.model
      ? "Hybrid agent · local model available"
      : "Local rules · optional model not installed";
  }
  if(guest&&phone){
    const guide=$("guide");
    const info=document.createElement("span");
    info.textContent=closed?"Simulation complete · No live changes":human?"Desk takeover active":c.proposal?"Review the details, then confirm":"Reply as the customer · Sample data only";
    guide.append(info);
    function shortcut(label,fn){
      const btn=document.createElement("button");btn.className="suggestion";btn.textContent=label;btn.onclick=fn;guide.append(btn);
    }
    if(closed)shortcut("View timeline →",()=>$("timeline").click());
    else if(!human&&c.example)shortcut(c.example,()=>submit("messages",{text:c.example}));
  }
  if ($("try")) $("try").onclick = () => $("customer").click();
  if (phone && c.call && c.separate) {const note=document.createElement("b");note.textContent="Customer tab · "+c.call.state;$("head").append(note)} if (phone && !closed && !guest) {
    const link = document.createElement("a");
    link.href = "/#chat/" + c.id + "/" + c.channel;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Open separate chat ↗";
    $("head").append(link);
  }

  if (phone && c.preview && ["Waiting", "Ops"].includes(c.state)) {
    const test = document.createElement("button");
    test.id = "silence";
    test.textContent = "Simulate no reply";
    test.onclick = async () => {
      test.disabled = true;
      try {
        await api("conversations/" + c.id + "/silence", {});

        await refresh();
      } catch {
        test.disabled = false;
        alert("This case is no longer waiting.");
      }
    };
    $("head").append(test);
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
    $("live").textContent = guest?"Public demo":"Connected";
    $("live").className = "ready";
  } catch {
    $("live").textContent = guest?"Reload demo":"Retrying…";
    $("live").className = "";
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
    revealThread();
    list();
    detail();
  }
};
for (const v of ["chat", "timeline", "customer"])
  $(v).onclick = () => {
    view = v;
    detail();
  };

$("options").insertAdjacentHTML(
  "beforeend",
  '<select id="language" aria-label="Language"><option value="">All languages</option></select>',
);
for (const [k, v] of Object.entries(languages))
  $("language").add(new Option(v, k));
function selectQueue(q) {
  queue = q;
  for (const b of $("queues").children)
    b.classList.toggle("chosen", b.dataset.q === q);
}
function reset() {
  page = 0;
  selectQueue("");
  for (const k of ["search", "status", "reason", "source", "language"])
    $(k).value = "";
}
function show(isReport) {
  reporting = isReport;
  $("desk").classList.toggle("chosen", !isReport);
  $("report").classList.toggle("chosen", isReport);
  $("title").textContent = isReport ? "Shipment insights" : "Rescue desk";
  $("workspace").hidden = isReport;
  $("insights").hidden = !isReport;
  if (!isReport) $("summary").textContent = "";
  list();
  detail();
}
$("clear").onclick = () => {
  reset();
  list();
  detail();
};
$("desk").onclick = () => show(false);
$("report").onclick = () => show(true);
$("filter").onclick = () => {
  $("options").hidden = !$("options").hidden;
  $("filter").setAttribute("aria-expanded", !$("options").hidden);
};
$("queues").onclick = (e) => {
  if (!e.target.matches("button")) return;
  selectQueue(e.target.dataset.q);
  $("status").value = "";
  page = 0;
  list();
  detail();
};
$("insights").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const source = $("source").value;
  reset();
  $("source").value = source;
  $(
    { reason: "reason", lang: "language", state: "status" }[b.dataset.key],
  ).value = b.dataset.value;
  if ($("options").hidden) $("filter").click();
  view = "chat";
  show(false);
  $("workspace").scrollIntoView({ block: "nearest" });
};
document.addEventListener("keydown", (e) => {
  if (
    e.key === "/" &&
    !reporting &&
    !$("modal").open &&
    !location.hash &&
    !e.target.matches("input,select")
  ) {
    e.preventDefault();
    $("search").focus();
  }
});
for (const k of ["search", "status", "reason", "source", "language"])
  $(k).oninput = () => {
    if (k === "status") selectQueue("");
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
  reset();
  if (reporting) {
    reporting = false;
    $("workspace").hidden = false;
    $("insights").hidden = true;
    $("desk").classList.add("chosen");
    $("report").classList.remove("chosen");
    $("title").textContent = "Rescue desk";
  }
  $("modal").close();
  await refresh();
  revealThread();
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
    const data = await r.json(); renderCall(data.call,cid,access,reloadChat);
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
  timer = setInterval(()=>{if(!busy&&!document.hidden)refresh()}, guest?10000:8000);
  refresh();
}

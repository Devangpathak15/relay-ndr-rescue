# Relay · Dellivery NDR rescue desk

[**Open the interactive demo**](https://relay-ndr-rescue-two.vercel.app/) · [Discovery](docs/discovery.md) · [Rollout and incident walkthrough](docs/walkthrough.md) · [Deployment and evidence](docs/vercel.md)

### Try a rescue in one minute

1. Open the demo without signing in. Use the suggested evening reply in **Customer view**. Read the proposed date in IST. Try changing the slot to morning before confirming.
2. Confirm, then open **View timeline**. Check the order of proposal, customer confirmation and simulated write. Open **Insights** to inspect the change in rescue actions.
3. Select **Plum** and try a five-digit PIN, then send a corrected six-digit PIN. Choose **boAt** for Hindi or **Mamaearth** for Tamil. On a fresh case choose **Simulate no reply** for a browser call, or switch to **Conversation** for desk takeover. Send STOP as the customer to test suppression.

Sample data stays in the tab and resets on reload. **Ops login** is for authorized staff only. The automated evaluator can use the public base URL without a desk token. Its requests use the supplied TMS sandbox key and persistent server-side storage.

### Local setup

Start with [Windows and VS Code instructions](docs/windows.md). This Node 24 application runs with built-in modules in rules-only mode. The optional Windows x64 runtime enables local Qwen inference. Read [discovery](docs/discovery.md) and [walkthrough](docs/walkthrough.md).

## Explore Relay

Open **Insights** to compare failure reasons, chat languages and workload for the selected source. Select a bar to filter the inbox. Press / to search for a brand or AWB. The desk queues separate in-progress shipments, human review and resolved cases.

The freight calculator is a scenario, not a measured result. Adjust the assumed share of shipments saved from return and the cost per return. For example, 2,000 shipments × 7% × ₹175 gives ₹24,500 gross avoided freight before operating costs. The pilot feed only contains NDRs. Do not apply an all-shipment RTO baseline to it without confirming the denominator.

## Run locally

From the project directory, run `node server.js` and open http://127.0.0.1:3000. On Windows, double-click **Review.cmd** for an offline instance on port 3176. The launcher automatically loads the extracted pilot events when available in the original workspace. Otherwise a fresh database has five simulated cases. Click **New demo** for a fresh case. Use **Customer view → Open separate chat** to play the customer in a separate tab. Treat that URL as private because its fragment grants access to one conversation. The desk can take over, send a reply, then resume automation.

For the supplied files, extract the ZIP outside the repository. In PowerShell, set the paths to your copies.

```powershell
$env:PILOT_FILE = 'C:\pilot\ndr_events.jsonl'
$env:DATA_DIR = 'data/pilot'
node server.js
```

**Demo** simulates write-back and accepts syntactically valid PINs except 999999. **Live** polls the sandbox and **Eval** starts from an evaluator key. Use the source filter to separate their metrics. Never put the ZIP, JSONL, database, keys or private chat links in Git.

## Sandbox and evaluation hooks

The [sandbox root](https://d2fx6o52qv8n2b.cloudfront.net/) describes the API. Use a fresh PowerShell session.

```powershell
$base = 'https://d2fx6o52qv8n2b.cloudfront.net/v1'
$tenant = Invoke-RestMethod "$base/sandbox/tenants" -Method Post -ContentType application/json -Body '{"name":"Rescue pilot"}'
$env:TMS_API_KEY = $tenant.api_key
$env:DATA_DIR = 'data/live'
$env:ENABLE_EVAL = '1'
node server.js
```

The server key enables full pagination of open events. Omit it for an eval-only deployment. Each evaluation uses the supplied key to look up the actual AWB and scopes state by tenant and NDR. The two JSON endpoints below require ENABLE_EVAL=1. Leave them disabled outside judging.

| POST | Input | Output |
| --- | --- | --- |
| /api/eval/conversations | {"awb":"…","tms_api_key":"…"} | {"conversation_id":"…","messages":[{"text":"…"}]} |
| /api/eval/conversations/{id}/messages | {"text":"kal shaam"} | {"messages":[{"text":"…"}]} |

A reply waits for any triggered TMS operation. A suppressed conversation returns an empty array. The evaluation ID is a bearer capability. Protect it from logs and use HTTPS.

## Design and operations

- **Ingest.** Poll all pages, then wait POLL_MS (180000 by default). Repeating the scan catches records skipped by shifting offset pages. Budget 40 pages for 2,000 events before retries. A rolling 30 calls/minute per key includes reads, writes and retries. Retry 429 using Retry-After, and transient errors with exponential delay and jitter.
- **Agent.** Local rules extract fields and classify language. Character trigram matching covers a small set of additional intents. For uncertain replies, the local Qwen model receives only terms from a fixed delivery vocabulary. It can suggest a follow-up or handoff. It cannot send free-form responses, confirm a change or call the TMS. Customer fields persist separately in the encrypted conversation. Templates and explicit confirmation constrain actions. No messages go to a hosted LLM. Missing language defaults to English. Enter ISO dates, weekday names or relative days. Dates use IST, today through +3, excluding Sundays. Same-city address changes need a number, landmark and serviceable PIN. Edit brands.json for language and action lists, a greeting and tone (neutral, warm or formal). Existing conversations keep their original configuration.
- **Write safety.** Serialize requests by tenant and contact. Persist the operation before sending it. Hash the tenant, NDR, AWB, action and exact payload into one Idempotency-Key. On restart replay an in-flight operation. After exhausted transient retries use **Retry write** to resend that operation. Definitive rejections go to the desk. Inspect the TMS before any manual correction. STOP suppresses further sends locally even if remote opt-out is unavailable.
- **Privacy.** SQLite stores encrypted conversation records including customer text and sandbox keys. Default local encryption material lives alongside the database. For hosting supply DATA_SECRET separately and keep it stable. Application logs exclude raw messages, addresses, keys and phones. The desk intentionally shows message content. Never enable proxy request-body logging. Set OPS_TOKEN on shared machines. Default loopback demo assumes a trusted local machine.
- **Timing.** The scheduler checks every five seconds. REMINDER_MS defaults to 1800000. One interval triggers a reminder and a second unanswered interval sends the case to Ops. Timers run while the process is awake.
- **Metrics.** Contacted counts opening messages recorded in this web channel. Resolved counts successful business writes including returns. Rescued counts successful address, prepaid or slot actions divided by all cases in the selected source. Median time spans creation to accepted resolution. A web message recorded in a thread does not prove readership. Cost assumes ₹0.50 per agent or desk message.

## Reproduce the checks

```powershell
node --test
node evaluate.js C:\pilot\sample_conversations.jsonl
```

The sample regression on a fixed Monday in IST matched 300/300 supplied conversations. It checks outcome class, write count, date, slot, address fields, rejected PIN handling and the reminder sequence. It uses a local six-digit PIN stub. These examples informed development and do not estimate hidden-test accuracy. There were 820 outbound messages and 183 rescue actions. Estimated cost is ₹410 / 183 = ₹2.24 per action before overhead. Set MESSAGE_INR and FIXED_INR to change evaluation assumptions.

For the full five-action read-back check use node verify-live.js with TEST_KEY as explained in the Windows guide. For an optional single sandbox write, set TEST_KEY to a disposable sandbox tenant key and run `node smoke.js`. This creates a fresh NDR, uses both hooks, races two confirmations and reads back the scheduled date and slot. It does not contact real customers.

## Linux evaluation service

Follow [Linux staging, secrets, storage and HTTPS verification](docs/linux.md). The image includes the Qwen CPU runtime. Run node download-model.js and node configure.js before building from a fresh source ZIP. Compose binds the protected desk and enabled evaluation API to 127.0.0.1:3180 and keeps encrypted state under /var/lib/relay in a Docker volume. Never mount over /app/data, which contains the model. The test tunnel is optional and temporary.
## Pilot limits

Web chat links require manual distribution. There is no WhatsApp provider, dispatcher undo API or final-delivery reconciliation. Outbound calls use an optional consent-gated adapter. Its provider requests were tested with a fake transport. Real telephony is unverified. The parser can miss unfamiliar wording, mixed intents and unusual address layouts. The desk must handle these and city changes. The local limiter resets on restart. Use shared coordination before scaling horizontally. Before real customer traffic add per-operator identity, expiring chat links, retention controls, monitoring, ingress quotas and a consented outbound channel.




## Free browser calls

Use **New demo → Start chat → Open separate chat**. Leave the customer tab open. The desk sends one reminder after 30 minutes and initiates one in-browser call at handoff after another 30 minutes if the demo customer tab is connected. **Simulate no reply** fast-forwards the wait. The Answer button plays an offline message synthesized with eSpeak NG in English, Hindi or Tamil. Hinglish uses Hindi audio. Choose **Continue in chat** to resume the agent. No microphone, phone line, API key or external service is involved. This is a one-way recorded browser call. It does not demonstrate live telephone delivery.

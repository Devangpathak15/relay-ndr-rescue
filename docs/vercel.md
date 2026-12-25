# Vercel pilot and verification

[Open Relay](https://relay-ndr-rescue-two.vercel.app/) on the production domain. Share only the URL. Neither the desk token nor the encryption secret belongs in a judging form.

| Surface | Agent and persistence | External effects |
| --- | --- | --- |
| Public demo | Five samples in tab memory. Shared agent logic and a small cosine-similarity intent classifier | Simulated PIN checks, TMS writes and browser audio. Refresh to reset. |
| Evaluation and protected desk | Node function, same hosted classifier, encrypted private Blob snapshot with conditional writes | Real sandbox lookups, serviceability checks and confirmed writes for evaluation cases. Desk-created samples remain simulated. |
| Long-running Node server | Local rules, optional Qwen and encrypted SQLite | Supports background polling, reminders and the separately configured voice adapter. |

## Reproduce the hosted pilot

Use Node 24 and npm ci. Import the repository into Vercel with the project root at the repository root. The checked-in vercel.json runs node build-vercel.js to produce web-dist and routes requests to api/relay.js. Attach a **private** Vercel Blob store in iad1. Configure BLOB_READ_WRITE_TOKEN via the store integration. Generate independent random OPS_TOKEN and DATA_SECRET values of at least 32 characters each. Keep DATA_SECRET stable across releases. Set ENABLE_EVAL=1 for judging. Deploy to the production domain and check /health, then verify /api/list rejects unauthenticated requests with 401.

The hosted function advances reminders when requests arrive. It does not run a background TMS poller or place telephone calls. Keep the desk open for request-driven reminders. Snapshot storage and per-instance rate limits are intended for low concurrency. A production rollout needs a scheduled worker, a shared per-tenant limiter and a transactional store for individual shipments. Reconcile pending writes against the TMS before retrying with the same operation key.

## Evidence from this pilot

- Run node --test. The development run passed 43 checks including opt-out, takeover, duplicate confirmation, ambiguous writes, demo audio state and confirmation gates. Model tests can skip on machines without local weights.
- With the supplied sample pack installed, run node evaluate.js. To exercise the hosted classifier in PowerShell, set $env:RELAY_HOSTED_TEST="1" before running the command. Both runs matched 300 of 300 provided outcomes with simulated writes. This is a regression set, with no claim of hidden-test accuracy. There were 820 outbound messages and 183 rescue actions. At an assumed ₹0.50 per message this is ₹2.24 per action, excluding infrastructure, operations and reattempt costs.
- In PowerShell set $env:RELAY_URL="https://relay-ndr-rescue-two.vercel.app" and run node verify-live.js. This creates synthetic sandbox records. The live run passed address correction, Hindi prepaid request, Tamil refusal, Hinglish reschedule and STOP. The harness checks the resulting TMS state and timeline after concurrent duplicate final messages. Lost-response recovery is tested separately with a simulated transport.

A scheduled attempt is an intermediate outcome. Only the final courier scan establishes a successful delivery. Compare final RTO and delivery rates against a control cohort before reporting actual savings.

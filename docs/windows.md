# Relay on Windows

Open the **rescue** directory in VS Code. Use Node 24 x64. Choose **Run and Debug → Relay · local pilot (F5)** and press F5. VS Code opens the local desk on port 3177. The project on this machine already has the model, runtime and pilot files.

For a terminal launch, run `node pilot.js` from the project root and visit http://127.0.0.1:3176. Review.cmd does the same. Close the server with Ctrl+C. F5 uses a separate review database to avoid conflicts. If you change the source, restart the server. If another instance is already running on the same port, stop it before starting a second copy.

## Restoring a fresh source ZIP

The source archive omits customer data, credentials, local databases, model weights and native binaries. It works immediately with five simulated examples. In a VS Code PowerShell terminal run these commands to restore the full pilot.

```powershell
.\import-pack.ps1 -Zip "$HOME\Downloads\1797841775583-dellivery_pack_v1.1.zip"
.\setup-ai.ps1
node --test
node evaluate.js
node pilot.js
```

The installer uses curl, npm and Node to fetch a 491 MB model and Windows CPU runtime. Re-run it after a network interruption to resume the verified download. No cloud model account is needed. The model comes from [Qwen2.5 0.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF). Use LOCAL_AI=0 for rules only.

## Three demos

1. **Model plus safe execution** — New demo → Cash unavailable. Send “Can I use my digital wallet?” Look for the local model suggestion in Timeline. Type “pay online”, then “yes”. The link is requested and payment stays pending.
2. **Change your mind** — New demo → Unreachable. Send a valid non-Sunday day and “afternoon” in separate turns. Change it to “evening” before saying “yes”. Inspect the single simulated booking.
3. **Silence** — New demo → Unreachable → Open separate chat. Keep the customer tab open. Back at the desk choose Simulate no reply to advance both waiting intervals. The customer tab shows an incoming call within four seconds. Choose Answer to hear the recorded prompt, then Continue in chat to reactivate delivery assistance. Decline, End call or a 45-second timeout leaves the case with Ops. Without a separate customer tab the same demo runs inside Customer view. The timeline records the outcome.

## Real sandbox check

Use a separate terminal from the pilot, with no real customer numbers. The following creates an isolated sandbox tenant and five test shipments, writes to the mock TMS, and checks the resulting shipment records. Output omits the tenant key.

```powershell
$base = 'https://d2fx6o52qv8n2b.cloudfront.net/v1'
$tenant = Invoke-RestMethod "$base/sandbox/tenants" -Method Post -ContentType application/json -Body '{"name":"Relay verification"}'
$env:TEST_KEY = $tenant.api_key
node verify-live.js
Remove-Item Env:TEST_KEY
```

For ongoing sandbox polling see the README. Keep the judging endpoints disabled in the offline pilot. A sandbox read-back proves an accepted TMS change. It does not prove the courier delivered the parcel.

## Optional outbound calls

Voice stays off by default. Demo and Eval records cannot dial. For a separately consented live pilot, server.js reads VOICE_MODE=twilio, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM and VOICE_CONSENT from the process environment. VOICE_CONSENT is a comma-separated list of exact AWB=+91XXXXXXXXXX pairs. Never add phone numbers from the supplied samples or sandbox. Configure only recipients who have explicitly agreed to receive a call. Use a voice-enabled account and verify provider support for the chosen language and caller ID before use. Calls can incur charges.

On the second unanswered interval, after the desk handoff, the adapter persists the call request and sends a fixed script via the [Twilio Calls API](https://www.twilio.com/docs/voice/api/call-resource) with [TwiML Say](https://www.twilio.com/docs/voice/twiml/say). It sends the two phone numbers and fixed localized message to the provider. It sends no delivery address, chat transcript or AWB. A queued request does not establish that anyone picked up. Check the provider console for final status. Lost responses never trigger automatic redial. A STOP blocks future requests but cannot recall audio already dispatched. These tests use a fake provider and do not place a real call.

# Linux staging and judging hooks

The production image targets Linux x86-64. It runs Node 24 as the unprivileged node user. The native Qwen CPU runtime and checksum-verified weights live under /app/data/ai. SQLite lives on the separate Docker named volume relay-ndr_shipments mounted at /var/lib/relay. Run only one replica. Both evaluation routes are enabled with ENABLE_EVAL=1. External voice calls are disabled. Test shipments arrive through the evaluation API using the caller's sandbox key. The server does not import the offline pilot.

## Start from source

Use Docker Engine with Compose v2 or later. Install Node 24 and curl on the build machine. The prepared workspace already has the weights. For an extracted ZIP, run the first command to fetch them, then generate persistent credentials once. This setup targets a trusted host with a private project directory.

```sh
node download-model.js
node configure.js
docker compose up --build -d --wait --wait-timeout 150
curl -fsS http://127.0.0.1:3180/health
```

Look for model_ready and eval_enabled set to true. Startup loads the model and classifies a synthetic message. Production refuses missing, short or equal secrets. Re-running configure.js preserves the original keys. Back up data/private/relay.env separately from the volume. Loss of DATA_SECRET makes existing records unreadable. Keep this file out of source control, screenshots, build contexts, support chats and public links. The ops token authorizes access to all customer conversations.

## Open the operations desk

Go to http://127.0.0.1:3180 and enter OPS_TOKEN from data/private/relay.env. In PowerShell, this command copies only that value to the clipboard. Clear the clipboard after sign-in.

```powershell
((Get-Content data/private/relay.env | Where-Object { $_.StartsWith('OPS_TOKEN=') }) -replace '^OPS_TOKEN=','') | Set-Clipboard
```

Do not give judges the encryption key. API evaluation requires no desk token. The homepage uses an access prompt. The public health URL confirms availability without login.

## Temporary public test

Run these commands from the source folder. The optional [Cloudflare Quick Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/) forwards HTTPS requests to only this service. It is for testing. Keep the PC awake, Docker running and the network connected. Recreating the preview container can change the address.

```sh
docker compose -f compose.yaml -f tunnel.yaml up --no-deps -d preview
docker compose -f compose.yaml -f tunnel.yaml logs preview
```

Set RELAY_URL to the actual HTTPS origin from the logs. The verifier uses a new disposable TMS key, independently reads each shipment, and checks that two concurrent final messages produce only one update. It refuses HTTP except on loopback and does not follow redirects.

```powershell
$env:RELAY_URL = 'https://YOUR-ASSIGNED-HOST'
node verify-live.js
```

For a Linux shell use `RELAY_URL=https://YOUR-ASSIGNED-HOST node verify-live.js`. After the five sandbox cases, run `./check-storage.ps1` in PowerShell for a controlled replacement test. It briefly interrupts the app. Avoid doing this during judging. Stop external access with `docker compose -f compose.yaml -f tunnel.yaml stop preview`. Stop the service with `docker compose stop relay`. Do not remove the volume.

## Stable hosting

For continuous availability, run the same Compose service on an always-on Linux host with persistent storage and a stable HTTPS reverse proxy pointing to loopback port 3180. Use a fixed domain and allow long requests for throttled TMS operations. Keep the environment file protected, restrict ingress, disable request-body logging, and preserve the volume across upgrades. Turn off ENABLE_EVAL in Compose after judging and recreate the service. The temporary test URL is unsuitable for unattended judging if this computer may sleep.

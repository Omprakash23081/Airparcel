# Airparcel on Cloudflare

The public Worker serves the web UI at https://airparcel.airparcel.workers.dev/ and sends only pairing requests to one SQLite-backed Durable Object. No file data is stored or relayed by Cloudflare. Pairing state stays in memory. A Worker deployment or restart can invalidate unused codes.

## Development

Install Wrangler 4 and Node 24. Run `node build-assets.mjs` once to initialize the asset directory, then `npx wrangler dev --local`. The build copies only approved static assets. For a release, run `npx wrangler deploy --dry-run`, then `npx wrangler deploy` in the intended account. Pushing to GitHub by itself does not deploy this Worker.

For browser checks set AIRPARCEL_URL to the site origin without a trailing slash. Run test_qr.py and test_ui.py with Python, Playwright Chromium, NumPy and OpenCV.

## Limits

Free Workers and Durable Objects have separate account quotas. See https://developers.cloudflare.com/workers/platform/limits/ and https://developers.cloudflare.com/durable-objects/platform/pricing/ for current limits. A typical completed pairing uses three dynamic requests. If the daily quota runs out, retry after 00:00 UTC. There is no automatic paid fallback.

The four-digit code is a one-time bearer code. Anyone who guesses it before expiry can receive the data. Use a private channel and avoid sensitive files. Both devices must use the same site and stay connected. The browsers use Google STUN for connection discovery. Restrictive networks may block direct WebRTC sessions.

There is no application file-size cutoff. Large files stream to disk in supporting browsers. Other browsers may need enough memory for the whole file. Text uses memory. Keep both devices awake until transfer completion.

## Local transfers

On studysharp.in the sender can select Local network only before creating a code. The receiver follows the same mode automatically. Public pairing requires internet access. Local mode uses host candidates with private addresses or browser mDNS names and no external ICE servers on the final connection. A VPN or routed private network can still carry traffic across the internet. Guest Wi-Fi and client isolation can prevent pairing.

For offline use on a trusted LAN, run Start-LAN.cmd on Windows with Node installed, then open the same printed Wi-Fi URL on both devices. Leave the terminal open. This uses plain HTTP on port 4180 and binds all interfaces. Use only on a trusted network. Direct disk saving may be unavailable over HTTP. Press Ctrl+C to stop the server.

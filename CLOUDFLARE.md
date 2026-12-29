# Airparcel on Cloudflare

The public Worker serves [Student Hub](https://studysharp.in/), [Airparcel](https://studysharp.in/airparcel/) and [Resume Builder](https://studysharp.in/resume-builder/). It sends only pairing requests to one SQLite-backed Durable Object. No file data is stored or relayed by Cloudflare. Pairing state stays in memory. A Worker deployment or restart can invalidate unused codes.

## Development

Install Wrangler 4 and Node 24. Run `node build-assets.mjs` once to initialize the asset directory, then `npx wrangler dev --local`. The build copies only approved static assets. For a release, run `npx wrangler deploy --dry-run`, then `npx wrangler deploy` in the intended account. Pushing to GitHub by itself does not deploy this Worker.

For browser checks set AIRPARCEL_URL to `https://studysharp.in/airparcel` without a trailing slash. Run test_qr.py and test_ui.py with Python, Playwright Chromium, NumPy and OpenCV.

## Limits

Free Workers and Durable Objects have separate account quotas. See https://developers.cloudflare.com/workers/platform/limits/ and https://developers.cloudflare.com/durable-objects/platform/pricing/ for current limits. A typical completed pairing uses three dynamic requests. If the daily quota runs out, retry after 00:00 UTC. There is no automatic paid fallback.

The four-digit code is a one-time bearer code. Anyone who guesses it before expiry can receive the data. Use a private channel and avoid sensitive files. Both devices must use the same site and stay connected. The browsers use Google STUN for connection discovery. Restrictive networks may block direct WebRTC sessions.

There is no application file-size cutoff. Large files stream to disk in supporting browsers. Other browsers may need enough memory for the whole file. Text uses memory. Keep both devices awake until transfer completion.

## Local transfers

The public site automatically prefers nearby WebRTC candidates. When both kinds are present and trickle ICE is supported, local candidates get a one-second head start before other routes are added. Otherwise WebRTC chooses the route. A direct internet path is not guaranteed on restricted networks. The first visit and four-digit pairing require internet. A service worker saves only static site assets. Reopen the same URL in the same browser after it shows Ready for offline use. On a shared LAN, the laptop can show an offer to either send or receive. The phone scans the offer and replies using an audible signal or a second QR. The offer contains a fresh AES-GCM key for the sound response. Only the local pairing description travels over audio. Displaying an offline pairing QR starts a local microphone request. Listening stops after at most 45 seconds, on a valid reply or when cancelled. The user can stop and restart listening. Local sessions use messages up to 256 KiB within the negotiated WebRTC limit. File bytes still travel via WebRTC. Run node test_sound.cjs for synthetic channel checks and python test_pairing.py for both transfer directions with simulated audio. The bundled jsQR 1.4.0 reader processes camera frames or photos locally. Both browsers need WebRTC and reachable local addresses. Run python test_offline.py to check offline reload and transfer after shutdown of the test server. The private LAN launcher uses host-only pairing without external ICE servers.

For the optional legacy launcher on a trusted LAN, run Start-LAN.cmd on Windows with Node installed, then open the same printed Wi-Fi URL on both devices. Leave the terminal open. This uses plain HTTP on port 4180 and binds all interfaces. Use only on a trusted network. Direct disk saving may be unavailable over HTTP. Press Ctrl+C to stop the server.

## Reconnection

A pair exchanges random nonces over WebRTC. Same-tab reloads and failed connections may use the combined temporary session token for up to 90 seconds after a loss. The /resume endpoint matches offers and answers in memory for up to 18 seconds. Both devices must reach the pairing service. LAN-only connections continue to use host-only candidates. Explicit Disconnect clears the tab ticket. When both original tabs stay open, interrupted file data resumes over a fresh ordered channel for the same session, batch and file number. The receiver retains its chunks or open writer, waits for pending writes and reports the next byte. File data stays in the browsers. Reloading a tab loses that file state. A failed retry or explicit disconnect releases pending transfers.

Run python test_reconnect.py with AIRPARCEL_URL set to the site origin to test same-tab reloads, link loss, bidirectional messaging and explicit disconnect. Run python test_resume.py to interrupt a download twice and a disk transfer once and verify both files.

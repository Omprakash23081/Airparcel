# Airparcel

**[Student Hub](https://studysharp.in/) · [Quick Notes](https://studysharp.in/notes/) · [Resume Builder](https://studysharp.in/resume-builder/) · [Open Airparcel](https://studysharp.in/airparcel/)** · [Local setup](#run-locally) · [Project structure](#project-structure) · [Testing](#testing) · [Deployment](CLOUDFLARE.md)

Share original files and text directly between browsers. Pair once, then send in either direction while both tabs stay open. No account, app installation or cloud file storage is required.

[![Airparcel desktop interface with Send and Receive panels](docs/airparcel.png)](https://studysharp.in/airparcel/)

## Send your first file

Airparcel connects one pair of browsers at a time. You can send multiple files together. Receive resets after each batch. If automatic downloads are blocked, use **Download again** within five minutes, before receiving another batch.

1. Open [Airparcel](https://studysharp.in/airparcel/) on both devices.
2. In **Send**, choose **Files** or **Text**, then select **Get share code**.
3. On the other device, enter the four digits in **Receive** or scan the QR with the phone camera. The transfer starts when the devices connect. If prompted, choose where to save the file.
4. Keep both tabs open. Either device can send more files or messages. Select **My devices → Disconnect** when finished.

> [!IMPORTANT]
> A four-digit code expires after five minutes and can be claimed once. Anyone who guesses it first can connect. Share it privately with someone you trust. Disconnect if an unexpected device joins.

## How it works

| Mode | Pairing | File transfer |
| --- | --- | --- |
| Online | A single-use code or QR link exchanges connection details through the pairing service. | The browser tries a local route first when possible, then a direct internet connection. |
| Offline | The cached app exchanges connection details through a QR and a short sound reply, or two QR scans. | Both devices need to be reachable on the same Wi-Fi or hotspot. |
| Self-hosted LAN | A local Node.js server handles codes on a trusted private network. | Both browsers open the same local server address. |

The public deployment uses **Cloudflare Workers** and a **Durable Object** for temporary pairing and reconnect requests. Online browsers can use STUN to discover addresses. Once paired, an encrypted WebRTC data channel carries file names, file bytes and text directly between the devices. Airparcel has no TURN relay. Restrictive networks may prevent a direct connection.

The sender reads a file in batches and limits how much data can wait in the browser or for receiver acknowledgement. The receiver reports byte offsets for progress and recovery. Supported desktop browsers can stream large files to a chosen destination. Other browsers may need memory for the entire file. Airparcel sets no fixed file-size cap. Browser memory, disk space and network conditions still matter.

### Offline QR pairing

Open the website online once on **each device** and wait for **Ready for offline use**. Later, use the same browser and address. Clearing site data removes the saved app.

| Direction | Laptop | Phone |
| --- | --- | --- |
| Laptop → phone | Select files or text, then **Show offline QR** | **Receive → Scan offline QR** |
| Phone → laptop | **Receive → Show QR to receive** | Select files or text, then **Scan to send** |

Keep Wi-Fi on. Allow the laptop microphone and wait until it is listening. Scan the laptop screen in Airparcel on the phone. The phone plays a short pairing signal automatically where supported. The laptop listens for up to 45 seconds. If playback is blocked, tap **Play pairing sound**. If sound fails, use **Scan reply QR** on the laptop or choose a photo of the reply QR.

Camera frames and microphone input are processed locally. The service worker caches the website assets. It does not cache transfer contents or pairing requests.

### Remember your own devices

Once connected, open **My devices → Remember device** and select **Accept & remember** on the other screen. Name the other device on each screen. Each browser stores a shared pairing secret locally. Open Airparcel online in the same browsers to reconnect to the last saved device, even after a restart. **My devices** lets you connect to another saved peer or **Forget** one. Only save private devices. A connected peer can send files without another approval. Disconnect ends the session and leaves saved devices intact. If both pages remain open and online, select **Connect** on either device to reconnect. The disconnected pages listen for a request from that pair through the pairing service. **Forget** removes the saved pairing and stops listening.

### Android Gallery

Open [Airparcel](https://studysharp.in/airparcel/) in Chrome on Android and tap **Install Airparcel** when available to register it as a share target. Select photos or videos in Gallery, choose **Share → Airparcel**, check the receiving device and tap **Send files**. The service worker hands shared items to the page once and expires unclaimed items after one minute. Normal browser transfers require no install.

### Reconnection and resume

After a dropped connection, the original tabs try to reconnect for up to 90 seconds. If both tabs retain the transfer state, the sender continues from the receiver’s byte offset. A same-tab refresh can restore pairing but loses the active file state. Resend the interrupted file after refreshing.

Both tabs must reach the pairing service to rebuild a closed connection. When fully offline, use **Cancel retry** and pair again by QR if necessary. **Disconnect** clears the tab’s temporary reconnect ticket.

## Run locally

For the full Student Hub, run `npm start` from the project directory and open the URL printed in the terminal. Select Airparcel, Resume Builder or Quick Notes. Notes are saved in local storage in the current browser and are lost if site data is cleared. For standalone Airparcel tests, use the commands below.

Use Node.js 22 or newer and a current WebRTC-capable browser. The local server requires no npm dependencies.

```sh
git clone https://github.com/Omprakash23081/Airparcel.git
cd Airparcel
npm run airparcel
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173) in two tabs for a local code transfer. Stop the server with Ctrl+C.

For a Windows LAN test, run [Start-LAN.cmd](Start-LAN.cmd) and open the printed Wi-Fi URL on both devices. It binds all interfaces on port 4180. Use a trusted private network. Plain HTTP on a LAN address may restrict camera, microphone, clipboard and disk access. Use the HTTPS site for the full offline QR flow.

## Project structure

| Path | Responsibility |
| --- | --- |
| [index.html](index.html), [style.css](style.css), [icon.svg](icon.svg) | Main interface, mobile layout and branding |
| [app.js](app.js) | Pairing UI, WebRTC channels, file streaming, progress, retry and resume |
| [devices.js](devices.js), [manifest.webmanifest](manifest.webmanifest) | Saved devices, authenticated reconnect and Android share target |
| [offline.js](offline.js), [sw.js](sw.js) | Network detection, QR exchange, camera scanning and offline cache |
| [pair-sound.js](pair-sound.js), [pair-input.js](pair-input.js) | Audio reply encoding, playback and microphone processing |
| [qr.js](qr.js), [jsQR.js](jsQR.js) | Bundled QR encoder and decoder |
| [worker.mjs](worker.mjs), [wrangler.jsonc](wrangler.jsonc) | Production pairing service and Cloudflare configuration |
| [server.mjs](server.mjs), [reconnect.mjs](reconnect.mjs) | Local HTTP server and shared reconnect logic |
| [build-assets.mjs](build-assets.mjs) | Copies public assets to the generated `.cf-public/` directory and versions the offline cache |
| [phone-to-computer.html](phone-to-computer.html), [send-large-videos.html](send-large-videos.html) | File transfer guides |
| [robots.txt](robots.txt), [sitemap.xml](sitemap.xml) | Search crawler configuration |
| [CLOUDFLARE.md](CLOUDFLARE.md), [render.yaml](render.yaml) | Current deployment notes and legacy Render configuration |
| [third-party/](third-party/) | Original notices for the bundled QR libraries |

## Testing

Use a Python environment with Playwright and Chromium. The QR image test also needs NumPy and OpenCV. Start the local server in a separate terminal and run these commands from the project root.

```sh
python -m pip install playwright numpy opencv-python
python -m playwright install chromium
node test_sound.cjs
```

Set `AIRPARCEL_URL` to `http://127.0.0.1:4173` in the test terminal. In PowerShell use `$env:AIRPARCEL_URL='http://127.0.0.1:4173'`. In Bash use `export AIRPARCEL_URL=http://127.0.0.1:4173`.

| Command | Checks |
| --- | --- |
| `python test_ui.py` | Text, code reuse, multiple files, streamed writes and disconnects |
| `python test_mobile.py` | Responsive layout, touch gestures, draft retention and QR navigation |
| `python test_qr.py` | Decoding a rendered QR and receiving text |
| `python test_lan.py` | Host-only pairing and received file bytes |
| `python test_offline.py` | Offline reload, missing Wi-Fi recovery, double QR and bidirectional sharing |
| `python test_mic.py` | Virtual microphone, autoplay fallback, stop and replay |
| `python test_pairing.py` | Simulated sound pairing and file integrity in both directions |
| `python test_devices.py` | Mutual consent, restart, multipart share handoff, reconnect and forget |
| `python test_reconnect.py` | Tab refresh, broken links and intentional disconnect |
| `python test_resume.py` | Repeated interruptions, resume offsets, file integrity and cancelled retries |

Run the tests sequentially. Offline and sound pairing tests start their own temporary servers on ports 4211 and 4212 by default. Browser simulations do not measure physical Wi-Fi speed, microphone quality or phone camera performance.

## Deployment

Run `node build-assets.mjs` to prepare the public directory. Follow [Cloudflare deployment notes](CLOUDFLARE.md) for the Worker, Durable Object and routing setup. Verify domain and account settings before deploying a fork.

## Third-party notices

The [QR encoder notice](third-party/QR-LICENSE.txt) includes the Apache 2.0 text and the original MIT attribution for Kazuhiko Arase’s QRCode library. The [jsQR notice](third-party/JSQR-LICENSE.txt) covers the QR decoder. These notices apply to their respective dependencies. The repository does not currently specify a separate license for Airparcel’s own code.

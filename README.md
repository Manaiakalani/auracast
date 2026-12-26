<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg" />
    <img src="docs/assets/logo-light.svg" alt="AuraCast logo" width="96" />
  </picture>
  <h1>AuraCast</h1>
  <p><strong>Put your own images, GIFs and text on a round LED badge.</strong></p>
  <p>
    <a href="LICENSE"><img src="https://img.shields.io/github/license/Manaiakalani/auracast" alt="MIT License" /></a>
    <a href="https://manaiakalani.github.io/auracast/"><img src="https://img.shields.io/badge/demo-live-00f2ff.svg" alt="Live demo" /></a>
  </p>
  <p>
    <a href="https://manaiakalani.github.io/auracast/">Live demo</a> &middot;
    <a href="#quick-start">Quick start</a> &middot;
    <a href="#features">Features</a> &middot;
    <a href="#bg02">BG02</a> &middot;
    <a href="#browser-support">Browser support</a> &middot;
    <a href="#development">Development</a> &middot;
    <a href="./PROTOCOL.md">Protocol</a>
  </p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/hero-dark.png" />
    <img src="docs/screenshots/hero-light.png" alt="AuraCast pattern picker with 30 animated patterns" width="800" />
  </picture>
</div>

Upload custom images, GIFs, animations, scrolling text, patterns, and QR codes: straight from your browser. No app store. No USB cable. No account.

---

> ### Just bought a round LED badge?
>
> The round LED smart badges sold on **Amazon**, **AliExpress**, **Temu**, and **TikTok Shop** as:
>
> <details>
> <summary>Names these badges are sold under</summary>
>
> **E87** · **E92** · **L8** · **X9** · **LED Smart Badge** · **Anime Smart Badge** · **Anime LED Pin** · **Aura Badge** · **DIY Light Up Pin** · **Wearable Display Pin** · **Round LED Name Tag** · **Smart LED Bluetooth Pin** · **Akinokai Display Pin** · **384x384 Round Pin** · **Programmable LED Badge** · **Custom Image Pin** · **Anime LED Lapel Pin** · **HiBadge** · **Bluetooth LED Pin** · **Round OLED Badge**
>
> </details>
>
> ...all use the same Jieli BLE chip and speak the same protocol. If you have one of these, **AuraCast works with it.**
>
> The stock **Zrun** app (also shipped as "LED Badge", "HiBadge", "Badgy") is buggy, ad-filled, and barely works on iOS. AuraCast is the open-source replacement.
>
> A badge that advertises as **BG02** looks like these and is a different device. It ships with **SuperBand**, not Zrun. Different board, different screen, different app, different Bluetooth. See [BG02](#bg02).

---

## Quick Start

1. **Press the side button** on your badge to wake it up
2. **Open AuraCast** in Chrome, Edge, Brave, Arc, or Opera: [launch it here](https://manaiakalani.github.io/auracast/)
3. **Click Connect** and pick your badge (`E87`, `E92`, `L8`, or `X9`) from the Bluetooth picker
4. **Drag in an image**, pick a pattern, type some text, or import a GIF: then click **Send**

That's it. The image appears on your badge in seconds.

> **iPhone / Safari / Firefox?** Those browsers cannot open Bluetooth themselves. The Python relay in [`relay/`](relay/README.md) runs on a computer that has a radio, and the phone uses that computer. A still image and the Painted Base loop were sent to a physical E87. See [Browser Support](#browser-support).

![Onto the round badge: a browser or a Python relay, a circular crop, and the E87, E92, L8, and X9](docs/diagrams/badge-flow.png)

---

## Features

| | Feature | Details |
|---|---|---|
| ✨ | **30 animated patterns** | Matrix Rain, Aurora Ribbons, Fireworks, Clock Face, Flow Field, Reaction Diffusion, Painted Base, Voronoi Crystals, Kaleidoscope, Danmaku, and more. Generated in the browser as looping clips. |
| 🖼️ | **Image upload** | Drag-and-drop JPEG, PNG, or WebP. Auto-cropped and fitted to the badge's circular 368x368 display. |
| 🎞️ | **GIF import** | Drop an animated GIF: frames are decoded, circular-cropped, and packed as a looping MJPEG animation on the badge. |
| 🔤 | **Text effects** | Static, marquee, rainbow, blink, bounce, typewriter, glow, and wave. Custom colors and fonts. |
| 🎬 | **Video clips** | Trim MP4/MOV clips to fit the badge's 900 KB storage. Frame-by-frame preview before sending. |
| 📱 | **QR codes** | High-contrast circular QR codes that scan right off the badge. |
| 🖼️ | **Image sequences** | Multi-frame slideshows that loop on-device. |
| 🔋 | **Battery + charging** | Live battery percentage with charging state indicator. |
| 🔆 | **Brightness control** | Adjust badge screen brightness via slider. |
| 🩺 | **Diagnostics** | One-click connection probe for troubleshooting. |
| 🌗 | **Material 3 design** | Dark/light theme with M3 Expressive design tokens. |
| 📲 | **PWA install** | Home-screen install from Chromium on HTTPS. The relay's plain HTTP address on a phone can skip the service worker. The page still runs. |
| 🔒 | **Fully private** | Zero analytics. Zero cookies. Zero tracking. Zero network requests beyond your own badge. |

Battery, brightness, and the 368×368 size are the E87-style badges. A BG02 is 240×240, comes with SuperBand, and uses the relay. See [BG02](#bg02).

<div align="center">
<table>
<tr>
<td align="center"><img src="docs/screenshots/desktop-pattern.png" width="380" alt="Pattern mode" /></td>
<td align="center"><img src="docs/screenshots/desktop-text.png" width="380" alt="Text mode" /></td>
</tr>
<tr>
<td align="center">Pattern mode: 30 animated loops</td>
<td align="center">Text mode: marquee, rainbow, typewriter</td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/desktop-image.png" width="380" alt="Image upload" /></td>
<td align="center"><img src="docs/screenshots/desktop-video.png" width="380" alt="Video clips" /></td>
</tr>
<tr>
<td align="center">Image upload with circular crop</td>
<td align="center">Video clip trimmer</td>
</tr>
</table>
</div>

<details>
<summary><strong>Mobile UI</strong></summary>
<br/>
<div align="center">
<img src="docs/screenshots/mobile.png" width="300" alt="AuraCast mobile UI" />
</div>
</details>

---

## Is My Badge Supported?

If your badge is:
- **Round** (35-45 mm diameter)
- Connects via **Bluetooth Low Energy** (advertises as `E87`, `E92`, `L8`, `X9`, or `LED Badge`)
- Came with the **Zrun** / **HiBadge** / **LED Badge** app
- Has a **full-color OLED/LCD display** (not a monochrome scrolling text badge)

...it almost certainly works. All these listings use the same **Jieli BR23** chipset. Some listings say 384x384. AuraCast writes a 368x368 circle, which is the size this firmware displays.

A badge named **BG02** can look like a match for that list and still be the LJ733 board in the next section.

<details>
<summary><strong>Not supported:</strong> square and rectangular scrolling-text badges</summary>

Square and rectangular scrolling-text badges (the old note cited 64x16 and 32x8 panels) use a different protocol. AuraCast does not speak it. The badge_magic repository this page used to link is gone, and there is no maintained project that clearly covers those two sizes. The closest living tools are for a different family, 11x44 and 12x48 LED name badges: [led-name-badge-ls32](https://github.com/fossasia/led-name-badge-ls32) and [Badge Magic](https://github.com/fossasia/badgemagic-app). They do not drive E87, E92, L8, or X9 round badges. Do not flash that firmware onto a round badge.

</details>

---

## BG02

A BG02 looks like the round E87 pins and is a different product. The board, the screen, the app in the box, and the Bluetooth conversation are all different. The public website sends pictures to the E87 family. A BG02 needs AuraCast running on a computer that has a Bluetooth radio.

| | E87, E92, L8, X9 | BG02 |
|---|---|---|
| Board | The Jieli chip those listings share | LJ733. The unit tested here is LJ733_MB_V1.5, firmware V35922 |
| Screen | 368×368 circle | 240×240 |
| App in the box | Zrun, HiBadge, or LED Badge | SuperBand |
| Bluetooth | The protocol the website speaks directly | A Nordic UART. The website's Connect list does not include this name |
| Where you open AuraCast | [The public site](https://manaiakalani.github.io/auracast/) | On your computer, through the [Python relay](relay/README.md) |
| What you can send | Photo, GIF, text, pattern, video, QR code | The same kinds of files. A GIF or video is converted to a short animation first, which is the file this badge plays |

### Send an image to an E87-style badge

Nothing to install. A push to `main` publishes this site on GitHub Pages, and that site is the app.

1. Wake the badge with the side button.
2. Open [AuraCast](https://manaiakalani.github.io/auracast/) in Chrome, Edge, Brave, Arc, or Opera.
3. Click **Connect** and pick the badge.
4. Choose **Image**, pick a photo, and click **Send**.

### Send an image to a BG02

The public site cannot reach this badge. You run the page and the relay on the computer that has Bluetooth. There is no second website to deploy.

Python 3.11 or newer is required. The Bluetooth library does not install on macOS system Python 3.9.

```bash
git clone https://github.com/Manaiakalani/auracast.git
cd auracast/web
npm install
npm run build

cd ../relay
python3 -m pip install -r requirements.txt
python3 -m auracast_relay
```

Then:

1. Open the address the relay prints, and add `?relay=1`. On the same computer that is `http://127.0.0.1:8787/?relay=1`. The flag tells every browser to use the relay and to build a 240×240 image. Without it, Chrome tries the E87 Bluetooth picker and the picture is the wrong size.
2. Close SuperBand, or turn Bluetooth off on the phone running it. While that app holds the badge, the computer cannot see it. Wake the BG02 with the side button. Turn any other badge off. The relay connects to the first matching name it hears.
3. Click **Connect**.
4. Choose **Image**, pick a photo, and click **Send**.

The badge keeps each picture. The side button cycles through them. AuraCast has no command to erase that storage.

A photo, a QR code, text, a pattern, a short GIF, and a short video were sent to a real BG02, and the badge accepted each one.

### How this differs from SuperBand

SuperBand is the iPhone and Android app sold with this badge. It is not Zrun with a new icon. The upload in AuraCast is the one SuperBand uses: a 240×240 photo, or a short 240×240 animation for anything that moves. A GIF or a video is converted before it is sent. Cropping and the preview happen in the page, then the file goes to the badge.

| | SuperBand | AuraCast on a BG02 |
|---|---|---|
| Who holds Bluetooth | The phone app. Close it before Connect, or the computer will not see the badge | The computer running the relay |
| Photo | 240×240 JPEG | The same |
| GIF, video, pattern, text | Converted to a short animation | The same conversion. You pick the file in the page |
| Firmware update | Not part of the session we captured | AuraCast does not flash this badge |
| Copy a picture from one badge to another | Not part of the session we captured | Not supported |
| Find the badge | SuperBand can flash the screen and play a beep | AuraCast does not send that. On this badge it keeps going until the side button stops it |
| Saved pictures | The side button cycles them | The same. AuraCast cannot erase them |
| Battery and brightness in this page | Not shown here | The AuraCast readout and slider are the E87 connection. They stay empty on a BG02 session |

For a phone on the same Wi-Fi, start the relay with `--lan` and open the address it prints, still with `?relay=1`. The phone only loads the page. The computer's radio sends the picture. `--lan` has no password, so use a network you trust.

---

## Browser Support

| Browser | Platform | Method |
|---|---|---|
| Chrome / Edge / Brave / Arc / Opera | Windows, macOS, Linux, Android, ChromeOS | Direct Web Bluetooth |
| Safari | macOS, iOS, iPadOS | Python relay on a computer with Bluetooth |
| Firefox | All | Python relay on a computer with Bluetooth |
| Chrome on iOS | iOS | Python relay (iOS Chrome is WebKit; the phone uses the computer's radio) |

### Browsers without Web Bluetooth

Safari, Firefox, and iOS Chrome cannot open a Bluetooth connection to the badge. [`relay/`](relay/README.md) is a small Python bridge for those browsers:

1. On a computer with Bluetooth: `cd relay && python3 -m pip install -r requirements.txt && python3 -m auracast_relay`
2. For an iPhone, add `--lan` and open the Wi-Fi address the relay prints. The phone does not talk to the badge. The computer's radio does. `--lan` has no password, so use a network you trust. That address is plain HTTP, so iOS may not install the service worker. Add to Home Screen from a Chromium browser on HTTPS when you want the installed app. The relay page itself still loads.
3. `cd web && npm run build` once so the relay can serve `web/dist`. On the same Mac, `npm run dev` proxies `/api` to `127.0.0.1:8787`. Restart the dev server if it was already running when that proxy was added.

The page calls `GET /api/status`, `POST /api/blob`, `POST /api/cancel`, `GET /api/diagnostics`, and `POST /api/cache/bust`. A still image and the Painted Base loop were sent to a physical E87. The unit tests still use a simulated badge. Chrome, Edge, Brave, Arc, and Opera on desktop or Android connect directly for an E87-style badge and do not need the relay. A BG02 is the exception, including in Chrome. See [BG02](#bg02).

---

## Tech Stack

- **Web app:** [Svelte 5](https://svelte.dev/), TypeScript, [Vite 8](https://vite.dev/), Tailwind CSS 4, Material 3 design tokens
- **Graphics:** Three.js for procedural pattern rendering, client-side image, GIF, AVI and QR encoding
- **Badge transport:** Web Bluetooth (Chromium) speaking the Jieli BLE protocol documented in [`PROTOCOL.md`](./PROTOCOL.md)
- **Relay:** Python 3 with `bleak`, exposing a small local HTTP bridge for Safari, Firefox, and iPhone
- **PWA / offline:** installable PWA with a service worker app shell; no analytics, cookies, or third-party requests
- **Tests:** Playwright visual, pattern and axe-core accessibility audits, plus Python `unittest` relay tests

## Development

```bash
# Clone
git clone https://github.com/Manaiakalani/auracast.git
cd auracast/web

# Install
npm install

# Dev server (HTTPS required for Web Bluetooth)
npm run dev

# Production build
npm run build
```

### Python relay (Safari, Firefox, iPhone)

```bash
# The block above leaves you in web/. Step back to the relay.
cd ../relay
python3 -m pip install -r requirements.txt
python3 -m unittest discover -s tests -v   # simulated badge, no radio
python3 -m auracast_relay                  # or --lan for a phone
```

Build `web/dist` first if you want the relay to serve the app. See [relay/README.md](relay/README.md). The unittest command talks to a simulated badge. A still image and the Painted Base loop were also sent to a physical E87.

### Testing and CI

```bash
# In web/
npm run check            # svelte-check + tsc
npm run check:visual     # Playwright visual audit (needs `npm run preview` running)
npm run check:patterns   # pattern content audit vs baseline
npm run check:a11y       # axe-core accessibility audit

# In relay/
python3 -m unittest discover -s tests -v   # simulated badge, no radio
```

CI (`.github/workflows/ci.yml`) builds the web app, type-checks it, runs the relay
tests against the simulated badge, and runs the visual, pattern, and
accessibility audits against a preview server. Pushes to `main` deploy the web
app to GitHub Pages via `.github/workflows/deploy-gh-pages.yml`.

<details>
<summary><strong>Project structure</strong></summary>

```
auracast/
├── README.md                ← You are here
├── PROTOCOL.md              ← Full BLE protocol reverse-engineering
├── DESIGN.md                ← Brand + design system spec
├── LICENSE                  ← MIT License
├── relay/                   ← Python BLE bridge for Safari, Firefox, iPhone
├── web/                     ← Svelte 5 web app
│   ├── src/
│   │   ├── App.svelte               Main app shell
│   │   ├── lib/                     Components, protocol, modes
│   │   ├── patterns/                30 procedural pattern generators
│   │   └── ...
│   ├── test/visual/                 Playwright visual, pattern, and a11y audits
│   └── README.md                    Web-specific build details
├── protocol-understanding/  ← Raw BLE captures + analysis
└── docs/
    ├── assets/              ← README logos
    ├── diagrams/            ← Architecture diagrams
    └── screenshots/         ← App screenshots
```

</details>
---

## Why Not Just Use the Zrun App?

| Zrun pain point | AuraCast |
|---|---|
| iOS Bluetooth permissions fail silently | Web Bluetooth in Chromium, or the Python relay for Safari and iPhone |
| Crashes on uploads over ~200 KB | Streaming uploader with retries, tested to 900 KB |
| Fills flash storage, refuses new uploads | Clips are fitted under 900 KB. Clear the gallery in Zrun if older files fill it. |
| Locked to whichever app the seller bundled | One app for every rebrand of the same chipset |
| Ads, account signup, telemetry | Zero ads, zero tracking, zero accounts, fully local |
| Closed source | MIT-licensed, fully auditable, PRs welcome |

That table is the E87 family and the Zrun app. A BG02 comes with SuperBand, which is a different app on a different board. See [BG02](#bg02).

---

## Protocol Documentation

The complete BLE protocol reverse-engineering for the E87 family, every byte of the FE/DC/BA framing, Jieli RCSP authentication handshake, file metadata, windowed data transfer, CRC, and capture format, lives in **[PROTOCOL.md](./PROTOCOL.md)**. That document is the Zrun capture. SuperBand on a BG02 uses a different upload, described in [BG02](#bg02).

---

## Contributing

Issues and pull requests are welcome: new badge support, protocol findings, relay improvements, and pattern ideas are all useful.

1. Open an issue first for larger changes so the approach can be discussed.
2. In `web/`, run `npm run build`, `npm run check`, and `npm run check:no-em-dash` before opening a PR (the build runs the dash check as a prebuild step).
3. Keep the app free of analytics, accounts, and third-party network calls; badges are configured entirely in the browser.
4. Include the badge model and firmware version when reporting a device-specific bug.

## Credits

<table>
<tr>
<td align="center" width="50%">
  <strong>Protocol cracked open by</strong><br/><br/>
  <a href="https://github.com/jumpingmushroom"><img src="https://github.com/jumpingmushroom.png" width="80" style="border-radius:50%" /></a><br/>
  <a href="https://github.com/jumpingmushroom"><strong>@jumpingmushroom</strong></a><br/>
  <sub>Python e87_badge library, protocol analysis, GIF support, Home Assistant integration</sub>
</td>
<td align="center" width="50%">
  <strong>Web Bluetooth bones by</strong><br/><br/>
  <a href="https://github.com/hybridherbst"><img src="https://github.com/hybridherbst.png" width="80" style="border-radius:50%" /></a><br/>
  <a href="https://github.com/hybridherbst"><strong>@hybridherbst</strong></a><br/>
  <sub>Original web uploader, BLE reverse-engineering, Jieli RCSP auth, MJPEG streaming</sub>
</td>
</tr>
</table>

Built on their shoulders. Painted in Material 3. Shipped over MJPEG.

---

## License

[MIT](./LICENSE): use it however you want.

---

<div align="center">

**[AuraCast](https://manaiakalani.github.io/auracast/)**: the open badge uploader

<sub>
Keywords: E87 smart badge · E92 smart badge · L8 LED badge · X9 LED pin · BG02 badge · LJ733 · SuperBand · round LED badge · anime badge app · LED smart pin · Zrun alternative · Zrun replacement · HiBadge alternative · Web Bluetooth badge · BLE LED badge · programmable LED pin · round OLED badge · anime LED lapel pin · Akinokai badge · Jieli badge · custom badge uploader · AuraCast
</sub>

</div>

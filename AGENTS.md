# AGENTS.md

## What this is

AuraCast: a web app (plus optional Python relay) that puts images, GIFs, text, patterns, and QR codes on Jieli-based BLE LED badges (E87/E92/L8/X9). Two parts:

- `web/` — Svelte 5 + TypeScript + Vite 8 + Tailwind 4, Three.js for pattern rendering, Web Bluetooth on Chromium.
- `relay/` — Python 3 (`bleak`) HTTP relay so Safari/Firefox/iPhone can reach a badge through a computer's radio.

`PROTOCOL.md` documents the badge protocol; the root README is the user guide.

## Commands

Run in `web/` (installed with npm):

```bash
npm run dev            # vite --host; proxies /api to the relay on 127.0.0.1:8787
npm run build          # prebuild runs `tokens` (M3 token generation) and check:no-em-dash
npm run check          # svelte-check + tsc — the typecheck entry point
npm run check:visual   # visual audit + hard assertions (needs a preview server)
npm run check:patterns # pattern audit vs baseline (`--update` / `update:patterns-baseline` to refresh)
npm run check:a11y     # axe-core audit
```

Relay (`relay/`, Python):

```bash
pip install -r requirements.txt        # bleak is the only runtime dep
python3 -m auracast_relay              # serves web/dist if present; http://127.0.0.1:8787
python3 -m auracast_relay --lan        # binds 0.0.0.0 for iPhone use (no password!)
python3 -m unittest discover -s tests -v   # simulated-badge tests, no bleak needed
```

## CI / Deploy

- `.github/workflows/ci.yml` (push/PR to main): web build + `npm run check`, relay unittest, then Playwright Chromium against a `vite preview` server running `check:visual`, `check:patterns`, `check:a11y`.
- `deploy-gh-pages.yml` (push to main): builds web with `BASE_PATH=/<repo>/` and deploys `web/dist` to **GitHub Pages**.

## Architecture & pitfalls

- Browser support differs by transport: Chromium uses native Web Bluetooth; everyone else goes through the relay's `/api/*` endpoints (`blob`, `status`, `cancel`, `diagnostics`, `cache/bust`). The frontend auto-detects `navigator.bluetooth`.
- A **BG02 badge is a different device** (LJ733 board, 240×240, JPEG/AVI over Nordic UART) — don't conflate it with the E87-style Qix-upload path (368×368, MJPEG).
- Build web **without** `BASE_PATH` for the relay (`web/dist` must be served at `/`); only the Pages build sets the base path.
- Badge storage is ~900 KB; clips must be trimmed to fit.
- Style gate: `npm run check:no-em-dash` runs as a prebuild step — no em dashes in web sources.
- M3 design tokens are generated (`npm run tokens`) before dev/build; regenerate rather than hand-editing token output.
- A passing simulated-badge unit test is not proof a physical badge accepts the file; real-device verification is separate.
- `--lan` mode is unauthenticated HTTP; use only on trusted networks.

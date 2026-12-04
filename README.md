# Palmorrery

**The solar system in the palm of your hand.**

A 3D orrery that you control with hand gestures through your webcam. Everything runs in the browser: hand tracking, gesture recognition and rendering. Your video never leaves your device.

> Status: **Phase 1 (MVP) in progress.** See [PLAN.md](PLAN.md) for the full roadmap: real orbital mechanics, Web Worker tracking, gestures you train yourself, and multiplayer classroom mode.

## Gestures

| Gesture             | Action              |
| ------------------- | ------------------- |
| Open hand (slowly)  | Spread the orbits   |
| Fist                | Pull the planets in |
| Tilt your open hand | Spin the system     |
| Pinch and move      | Rotate the view     |
| Point               | Select a planet     |
| Peace sign          | Pause or play time  |
| Two hands           | Zoom                |

No camera? Everything also works with the mouse and keyboard (`1`–`9`, `←` `→`, `Space`, `L`, `R`), or open the app with `?mode=mouse`.

## How it works

```
Webcam ─► MediaPipe HandLandmarker ─► @palmorrery/gesture-engine ─► GestureController ─► Three.js scene
          21 landmarks per hand        features → classifier →       gestures → intents     particle bodies
          (WASM + WebGL, on device)    debounce → One Euro filter
```

- **`packages/gesture-engine`**: pure TypeScript with no DOM or WebGL dependencies. It turns raw landmarks into stable gestures:
  - **Invariant features.** Finger extension comes from joint angles and reach ratios, so it doesn't change with hand position, size or 3D rotation (this is tested).
  - **Rule-based classifier** with **hysteresis** for pinch, so it doesn't flicker at the threshold.
  - **Debouncing.** A gesture must be held for 120 ms before it counts.
  - **One Euro filter** (Casiez et al., CHI 2012). It removes jitter when your hand is still and adds very little lag when it moves.
- **`apps/web`**: the Vite app. MediaPipe is **lazy-loaded** only when the camera starts, and its WASM and model are **self-hosted**, so the site makes no third-party requests at runtime.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # lint + typecheck + tests + build
```

The camera only works on `localhost` or over HTTPS.

## Quality

- TypeScript in strict mode (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)
- Vitest unit tests with **≥ 90% coverage enforced** on the packages
- GitHub Actions runs lint, format check, typecheck, coverage and build on every push and PR

## Tech

TypeScript · Three.js · MediaPipe Tasks Vision · Vite · Vitest · ESLint · Prettier · GitHub Actions · Netlify

## License

MIT

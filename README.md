# Palmorrery

**The solar system in the palm of your hand.**

A 3D orrery that you control with hand gestures through your webcam. Everything runs in the browser: hand tracking, gesture recognition and rendering. Your video never leaves your device.

> Status: **Phase 1 (MVP) done.** See [PLAN.md](PLAN.md) for the full roadmap: real orbital mechanics, Web Worker tracking, gestures you train yourself, and multiplayer classroom mode.

Your webcam feed sits behind the scene and your hand skeleton is drawn on top of it, so you can see exactly where your fingers are. There are four models to explore, each made of tens of thousands of particles:

1. **Solar System.** The Sun and eight planets, placed where they are on today's date.
2. **Milky Way.** The bulge and bar, Sagittarius A\*, four spiral arms, the Orion Spur with our Sun, and globular clusters.
3. **Earth Interior.** Inner core, outer core, mantle and crust.
4. **The Sun.** Core, radiative zone, convection zone, photosphere and corona.

Open your hand and the model comes apart in an exploded view, with each part moving off in its own direction. Pinch a part to pull it out towards you and read about it.

## Gestures

| Gesture             | Action                                      |
| ------------------- | ------------------------------------------- |
| Open hand (slowly)  | Expand the exploded view                    |
| Fist                | Put the model back together                 |
| Tilt your open hand | Rotate the model                            |
| Point               | Inspect the part under your fingertip       |
| Pinch               | Grab a part and pull it out; it follows you |
| Peace sign          | Next model                                  |
| Two hands           | Zoom                                        |

Keys: `1`–`4` jump to a model, `←` `→` previous/next, `T` guided tour, `M` sound on/off, `Space` pause time, `L` labels, `R` reset view, `Esc` put everything back.

No camera? Everything also works with the mouse: drag to rotate, click a part to pull it out, and use the explode slider. Deep links: `?mode=mouse&model=4&explode=1`.

The sound (an ambient drone, chimes and whooshes) is synthesized with the Web Audio API, so there are no audio files to download.

## How it works

```
Webcam ─► MediaPipe HandLandmarker ─► @palmorrery/gesture-engine ─► GestureController ─► Three.js Stage
          21 landmarks per hand        features → classifier →       gestures → intents     4 particle models
          (WASM + WebGL, on device)    debounce → One Euro filter
```

- **`packages/gesture-engine`**: pure TypeScript with no DOM or WebGL dependencies. It turns raw landmarks into stable gestures:
  - **Invariant features.** Finger extension comes from joint angles and reach ratios, so it doesn't change with hand position, size or 3D rotation (this is tested).
  - **Rule-based classifier** with **hysteresis** for pinch, so it doesn't flicker at the threshold.
  - **Debouncing.** A gesture must be held for 120 ms before it counts.
  - **One Euro filter** (Casiez et al., CHI 2012). It removes jitter when your hand is still and adds very little lag when it moves.
- **`apps/web`**: the Vite app. Landmarks are mapped through the same `object-fit: cover` transform as the mirrored video, so the drawn skeleton and the cursor sit exactly on your real hand. Pull-out works by casting a ray from the camera through your pinch point and moving the part along it. MediaPipe is **lazy-loaded** only when the camera starts, and its WASM and model are **self-hosted**, so the site makes no third-party requests at runtime.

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

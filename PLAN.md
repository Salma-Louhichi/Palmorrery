# Palmorrery — Build Plan

> The solar system in the palm of your hand.
> A gesture-controlled, astronomically accurate 3D orrery that runs entirely in the browser.

This is the master plan. Each phase ends with a **Definition of Done (DoD)**: a phase is finished only when every DoD box is ticked.
Work top to bottom. Phases 0–3 make a strong portfolio project. Phases 4–6 make it stand out.

---

## 0. Guiding principles

1. **$0 to build, $0 to run.** Every tool and service below has a free tier that covers this project. No credit card needed.
2. **Video never leaves the device.** Hand tracking runs locally. Multiplayer sends only small gesture and scene messages.
3. **Engineering over effects.** Every visual feature should come with a design decision, a test, or a measurement you can talk about in an interview.
4. **Always deployable.** `main` is always green and always live. Work in short branches with small PRs.
5. **Measure, don't guess.** Track FPS, tracking latency and bundle size from day one.

---

## 1. Free stack

| Concern                   | Choice                                                                             | Why / cost                                                               |
| ------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Language                  | **TypeScript** (strict)                                                            | Type-safe; the industry default                                          |
| Build tool                | **Vite**                                                                           | Fast dev server; free                                                    |
| 3D                        | **Three.js**                                                                       | The most widely used WebGL library; MIT                                  |
| Hand tracking             | **MediaPipe Tasks Vision `HandLandmarker`**                                        | 21 3D landmarks per hand, runs in-browser via WASM/WebGL; Apache-2.0     |
| ML (custom gestures)      | **TensorFlow.js** (or our own k-NN)                                                | In-browser training; Apache-2.0                                          |
| Unit tests                | **Vitest**                                                                         | Vite-native; free                                                        |
| E2E tests                 | **Playwright** with Chrome's **fake camera** (`--use-file-for-fake-video-capture`) | Real hand video in CI, no webcam needed                                  |
| Lint/format               | **ESLint** (typescript-eslint) + **Prettier**                                      | Free                                                                     |
| Monorepo                  | **npm workspaces**                                                                 | Built into npm; no extra tool                                            |
| CI                        | **GitHub Actions**                                                                 | Free for public repos                                                    |
| Hosting (web)             | **Cloudflare Pages** (or Netlify / GitHub Pages)                                   | Free static hosting with HTTPS (the camera requires HTTPS)               |
| Realtime backend          | **Cloudflare Workers + Durable Objects** (free plan)                               | WebSocket rooms at the edge. Fallback: Node + `ws` on Render's free tier |
| Shared schemas            | **Zod**                                                                            | Runtime-validated messages shared by client and server                   |
| Planet data               | **JPL "Approximate Positions of the Planets"** (Standish) Keplerian elements       | Public domain (NASA/JPL)                                                 |
| Validation data           | **JPL Horizons API**                                                               | Free and public; used offline to build test fixtures                     |
| Textures (optional)       | NASA imagery (public domain) / Solar System Scope (CC BY 4.0, attribute)           | Free                                                                     |
| Performance audits        | **Lighthouse CI**                                                                  | Free, runs in Actions                                                    |
| Error tracking (optional) | **Sentry** developer plan                                                          | Free tier                                                                |
| Releases                  | **Changesets** + npm                                                               | Free for public packages                                                 |
| Diagrams / video          | **Excalidraw** / **OBS Studio**                                                    | Free                                                                     |

---

## 2. Architecture

```
┌──────────────────────────── Browser ────────────────────────────┐
│                                                                 │
│  Webcam ─► HandTracker (MediaPipe, later in a Web Worker)       │
│                 │  HandFrame[] (21 landmarks × hands, timestamp)│
│                 ▼                                               │
│        @palmorrery/gesture-engine   (pure TS, no DOM, 100% tested)│
│          features → classifier → stabilizer → smoothing         │
│                 │  GestureState (gesture, openness, pinch, roll…)│
│                 ▼                                               │
│        Controller (maps gestures → intents: explode, rotate,    │
│                    zoom, select, next scene, scrub time)        │
│                 │                                               │
│        ┌────────┴─────────┐                                     │
│        ▼                  ▼                                     │
│   Scene (Three.js)    UI / HUD (DOM)        ◄── mouse/keyboard  │
│        ▲                                         fallback       │
│        │ positions                                              │
│   @palmorrery/orbital  (Kepler solver, JPL elements, time)      │
│                                                                 │
│   Multiplayer client ◄──── WebSocket (JSON, Zod-validated) ────►│── Cloudflare Durable Object "Room"
└─────────────────────────────────────────────────────────────────┘
```

**Key boundaries**

- `gesture-engine` knows nothing about Three.js, the DOM or MediaPipe. It takes landmark arrays and returns state. That makes it testable, reusable and publishable on npm.
- `orbital` is pure math. Given a date, it returns heliocentric positions, and it is validated against JPL Horizons.
- The app layer is a thin glue layer.

### Repository layout

```
palmorrery/
├─ apps/
│  ├─ web/                  # Vite + Three.js app
│  └─ server/               # (Phase 6) Cloudflare Worker + Durable Object
├─ packages/
│  ├─ gesture-engine/       # landmarks → gestures (publishable)
│  ├─ orbital/              # (Phase 3) ephemeris math
│  └─ protocol/             # (Phase 6) shared Zod message schemas
├─ e2e/                     # (Phase 2) Playwright tests + fake-camera videos
├─ docs/                    # architecture diagram, ADRs, benchmarks
├─ .github/workflows/       # CI, deploy, Lighthouse
├─ PLAN.md                  # this file
└─ README.md
```

---

## Phase 0 — Foundations (½–1 day)

**Goal:** an empty but professional repo where CI is green.

- [x] `git init`, connect to `github.com/Salma-Louhichi/Palmorrery`
- [x] npm workspaces root `package.json` (`apps/*`, `packages/*`)
- [x] `tsconfig.base.json` with `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`
- [x] ESLint flat config + Prettier + `.editorconfig`
- [x] `.gitignore`, `.nvmrc` (Node 20)
- [x] Scripts: `dev`, `build`, `test`, `typecheck`, `lint`, `format`
- [x] GitHub Actions `ci.yml`: install → lint → typecheck → test → build on every push and PR
- [x] Hosting: GitHub Pages, deployed by CI only after every check passes, then smoke-tested live (moved from Netlify, whose credit plan paused deploys)
- [ ] GitHub settings: protect `main` (require CI), enable Dependabot, add description and topics
- [x] LICENSE (MIT)

**DoD:** pushing to `main` runs CI green and deploys a "Hello Palmorrery" page over HTTPS.

---

## Phase 1 — MVP: see your hand move planets (1–2 weeks)

**Goal:** a deployed demo you can show someone.

### 1a. Gesture engine (`packages/gesture-engine`)

- [x] Types: `Vec3`, `Landmarks` (21 points), `HandFrame { landmarks, handedness, timestamp }`, `GestureState`
- [x] Landmark index constants (wrist, finger MCP/PIP/DIP/TIP)
- [x] **Normalization:** translate to wrist and scale by palm size (wrist → middle MCP), so results don't depend on distance from the camera
- [x] **Features:** per-finger extension (from joint angles, so rotation doesn't matter), thumb extension, pinch distance, openness (0–1), palm center, palm roll, palm normal
- [x] **Rule-based classifier:** `open`, `fist`, `point`, `pinch`, `peace`, `none`
- [x] **Stabilizer:** a gesture must hold for N ms before it is emitted; pinch uses hysteresis (enter < 0.25, exit > 0.40)
- [x] **One Euro filter** for smoothing continuous values (low jitter, low lag)
- [x] `GestureEngine.update(frames)` → `GestureState` (single hand + two-hand zoom distance)
- [x] Unit tests with synthetic hand poses, including rotated, scaled and translated copies to prove invariance

### 1b. Hand tracking (`apps/web/src/tracking`)

- [x] `HandTracker` wrapping MediaPipe `HandLandmarker` (VIDEO mode, 2 hands, GPU delegate with CPU fallback)
- [x] Camera permission flow, with clear errors for denied access, no camera, or an insecure context
- [x] Measure inference time per frame and expose it to the HUD
- [x] Draw the hand skeleton on a mirrored preview overlay

### 1c. Scene (`apps/web/src/scene`)

- [x] Renderer, camera, resize handling, capped device pixel ratio
- [x] Particle sun (additive blending, glow), 8 particle planets, Saturn's ring, dotted orbit rings, starfield
- [x] Planets on circular orbits with periods proportional to the real ones (real orbits come in Phase 3)
- [x] `explode` parameter (0 = huddled together, 1 = full orbits), animated smoothly
- [x] Projected HTML labels; highlight the selected body
- [x] Mouse fallback: OrbitControls, explode slider, click-to-select (raycast)

### 1d. Controller + UI

- [x] Gesture mapping: open hand → explode follows openness; fist → assemble; hand roll / horizontal position → rotate; point → select the body nearest the fingertip; two hands → zoom
- [x] HUD: gesture chip, openness bar, explode bar, FPS, tracking ms
- [x] Info card with facts for the selected body
- [ ] Intro screen: "Start camera" / "Use mouse"; keyboard shortcuts (1–9 select a planet, Space pause, R reset)

**DoD:** deployed; works in Chrome and Edge on a laptop webcam; mouse fallback works without a camera; the gesture engine has ≥ 90% test coverage; CI is green.

---

## Phase 2 — Gesture quality & testing (1 week)

**Goal:** make gestures reliable and prove it.

- [x] **Landmark recorder:** guided recorder (`?record`) that saves `HandFrame[]` and labelled prompt windows to JSON
- [ ] Record fixture sessions: each gesture, transitions, fast motion, both hands, poor light
- [x] **Replay tests:** feed recorded sessions through the engine in Vitest and assert the gesture timeline (for example "fist from 1.2 s to 2.0 s"). No camera needed.
- [ ] **E2E:** Playwright launches Chrome with `--use-fake-device-for-media-stream --use-file-for-fake-video-capture=e2e/fixtures/open-close.y4m` (convert your own recorded clip with `ffmpeg`), then asserts the HUD shows `Open` → `Fist`
- [ ] Per-user calibration: "show open hand, then fist" to set personal thresholds
- [ ] Handle a lost hand gracefully (fade state, no jumps when it reappears)
- [ ] Debug panel (`?debug=1`): raw versus smoothed values, per-finger extension, latency graph

**DoD:** replay tests and E2E run in CI; the gesture confusion between scripted gestures in fixtures is documented in `docs/benchmarks.md`.

---

## Phase 3 — Real orbital mechanics (1 week)

**Goal:** a real orrery. Planet positions are correct for any date.

- [x] `packages/orbital`: JPL Standish Keplerian elements plus their per-century rates (valid 1800–2050)
- [x] Julian date and centuries since J2000 conversions
- [x] Kepler's equation solved with Newton–Raphson (tolerance 1e-8, with tests for high eccentricity)
- [x] Orbital plane → heliocentric ecliptic coordinates → scene coordinates (with a visual distance compression such as `log` or `pow(r, 0.5)`, labelled "distances not to scale")
- [x] Draw true elliptical, inclined orbit paths from the elements
- [x] Time controller: play, pause, speed (1 day/s … 10 years/s), "now", date picker; **wrist rotation scrubs time** (a fist turned like a dial)
- [x] Validation: fetch ~50 reference positions from JPL Horizons once with a script, commit them as fixtures, and assert the error is below the documented Standish tolerance
- [x] Earth's Moon from Meeus's lunar theory, within 36″ of Horizons (Galilean moons: optional, not done)
- [x] Eclipse finder, matching all 54 eclipses of 2017–2028 in NASA's catalogue
- [x] Event presets: Apollo 11, Voyager 1, Mars 2003, Great Conjunction 2020, next solar and lunar eclipse, "Now"

**DoD:** positions match Horizons within tolerance in CI; the README shows a screenshot labelled with a real date.

---

## Phase 4 — Performance engineering (1 week)

**Goal:** fast and smooth on modest laptops, with numbers to prove it.

- [x] Move `HandLandmarker` into a **Web Worker** (send `ImageBitmap` frames as transferables) so the render loop never waits on ML
- [x] Frame dropping: never queue more than one frame for inference
- [x] GPU particles: move particle motion into custom vertex shaders (`ShaderMaterial`) and update only uniforms per frame
- [x] Adaptive quality: lower the resolution in steps when FPS < 45 for 2 s, undo a step that doesn't help
- [x] Performance HUD: FPS, frame time p50/p95, inference ms, end-to-end camera→motion latency (`?bench` for a 10 s report)
- [x] Budgets enforced in CI: start-up JS and CSS (gzip) < 250 KB, lazy chunks < 200 KB; Lighthouse accessibility 100, best practices and SEO ≥ 95, performance ≥ 90 with a GPU (CI has none, so its bar is set for software rendering)
- [x] Self-host the MediaPipe WASM and model, loaded only when the camera starts
- [x] `docs/benchmarks.md`: worker vs main thread, 47k and 112k particles, on an M1

**DoD:** 60 fps with ≥ 150k particles on your laptop; measured latency documented; budgets fail CI when exceeded.

---

## Phase 5 — Train your own gestures (1–2 weeks)

**Goal:** users teach the app new gestures in seconds, without a server.

- [x] Feature vector: normalized 21×3 landmarks (63 values) plus finger-extension features
- [x] Recorder UI: "Hold your gesture for 3 seconds" → ~90 samples, plus a "none" class collected automatically
- [x] Model: start with **k-NN** (instant, no training step), then add a small **TensorFlow.js MLP** and compare the two
- [x] Data augmentation: small rotations, scale and jitter
- [x] Hold out 20% of samples to show accuracy and a confusion matrix in the UI
- [x] Persist models and datasets in **IndexedDB**; export and import as JSON
- [x] Map a custom gesture to any action (next scene, toggle labels, play/pause time)
- [x] Load TF.js only when this feature is opened, to keep the main bundle small

**DoD:** a new gesture trains in under 10 s; held-out accuracy is reported; k-NN vs MLP trade-offs are written up in an ADR (`docs/adr/`).

---

## Phase 6 — Multiplayer "Classroom mode" (1–2 weeks)

**Goal:** a teacher's hand drives everyone's sky in real time.

- [x] `packages/protocol`: Zod schemas for `hello`, `welcome`, `state`, `presence`, `raise-hand`, `bye`, versioned, with size limits (`control-request` and `ping` not yet)
- [x] Transport: **WebRTC data channels via PeerJS** (no server of our own, no account). The free PeerJS server only introduces browsers. A Cloudflare Durable Object server stays an option for later.
- [x] Rooms with short codes (`ORB-7K2-QXM`), a share link and a QR code
- [x] Roles: host (controls) and viewers (follow); "raise hand", then the host can give that student control and take it back
- [x] Sync: host sends compact state (explode, rotation, zoom, selection, sim time) at 15 Hz; viewers interpolate for smoothness
- [x] Presence: viewer count, and named pointers (students' on the teacher's screen, the teacher's on everyone's)
- [x] Reliability: reconnect with exponential backoff and state resync on rejoin; host-side rate limiting, message size limits and a viewer cap
- [x] Tests: protocol unit tests; host and viewer over an in-memory network; a two-browser Playwright test through the real PeerJS server, in CI

**DoD:** two devices on different networks stay in sync with p95 latency documented; the server never receives video.

---

## Phase 7 — Content & experience (1 week, can run in parallel)

- [ ] Scenes: Solar System, Sun interior layers, Earth interior layers, Milky Way (spiral particle galaxy). Peace sign or ←/→ switches scenes, with a cross-fade (particles morph between shapes)
- [x] Exploded-view inspection for layered bodies (core → mantle → crust)
- [x] Guided tour: a scripted camera path with captions (press `T`)
- [ ] Sound: Web Audio ambient drone; planets "sing" at pitches derived from their orbital periods (sonification); `M` toggles music
- [ ] Facts content kept in `content/*.json`, separate from code

---

## Phase 8 — Polish, accessibility, reach (1 week)

- [x] Accessibility: every action has a keyboard path; ARIA live region announces selections; `prefers-reduced-motion`; WCAG 2.1 AA checked with axe in Playwright
- [x] i18n: English, French, Arabic (RTL layout), using a tiny typed dictionary
- [x] PWA: installable, offline after first load (service worker caches the model the first time the camera starts)
- [x] Mobile: touch gestures plus front camera; responsive HUD
- [x] Privacy page: what runs where, and that no video is uploaded
- [x] Security headers: CSP (`_headers` file), `Permissions-Policy: camera=(self)`, tested in the browser
- [ ] Error tracking with Sentry free tier (optional), with no PII

---

## Phase 9 — Portfolio packaging (2–3 days, do not skip)

Recruiters spend about 30 seconds on a repo. This phase is about those 30 seconds.

- [x] **README:** hero GIF in the first screen, live demo link, one-paragraph pitch, feature list, architecture diagram, performance table, "How it works", "Design decisions", and running it locally in 3 commands
- [x] `docs/architecture.md` with diagrams (Mermaid, so they live in the repository)
- [x] ADRs in `docs/decisions`: rules before ML, worker tracking, k-NN and the neural network, WebRTC classroom, squeezed distances
- [x] Publish `@palmorrery/gesture-engine` on npm with its own README and example (0.1.0, 9 Dec 2026)
- [ ] 60–90 s demo video (OBS) on YouTube/LinkedIn
- [ ] Write-up on dev.to or LinkedIn: "How I built a gesture-controlled orrery in the browser"
- [ ] CV bullet with real measured numbers
- [ ] Pin the repo on your GitHub profile

---

## Engineering standards (all phases)

- **Git:** short-lived branches (`feat/…`, `fix/…`), Conventional Commits (`feat(gesture): add pinch hysteresis`), squash-merge PRs
- **PRs:** small; CI must be green; include a screenshot or GIF for visual changes
- **Testing pyramid:** many unit tests (engine, orbital, protocol) → replay tests → a few E2E
- **Coverage targets:** `gesture-engine` and `orbital` ≥ 90%; app layer covered by E2E
- **Versioning:** SemVer via Changesets for packages; app tags `v0.1.0` (Phase 1), `v0.2.0` (Phase 2) …
- **Issues:** one GitHub issue per checkbox group, plus a GitHub Projects board (free) to show planning

## Risks & mitigations

| Risk                              | Mitigation                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| Tracking is jittery in poor light | One Euro filter, hysteresis, calibration, and a visible "tracking quality" indicator |
| Slow on low-end laptops           | Worker, adaptive quality, CPU/GPU delegate fallback                                  |
| Camera blocked or unavailable     | Full mouse, keyboard and touch fallback from day one                                 |
| CDN or model download failure     | Self-host the model; show a retry UI                                                 |
| Free-tier limits change           | Hosting is static (portable to any host); server has a Node fallback                 |
| Scope creep                       | Phases 0–3 are the "ship it" line; everything after is a bonus                       |

## Timeline (part-time, ~15 h/week)

| Week | Milestone                         |
| ---- | --------------------------------- |
| 1    | Phase 0 + Phase 1a/1b             |
| 2    | Phase 1c/1d → **v0.1.0 live**     |
| 3    | Phase 2                           |
| 4    | Phase 3 → **v0.3.0, real orrery** |
| 5    | Phase 4                           |
| 6–7  | Phase 5                           |
| 8–9  | Phase 6                           |
| 10   | Phases 7–9 → **v1.0.0**           |

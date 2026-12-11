# Palmorrery

**The solar system in the palm of your hand.**

A 3D orrery that you control with hand gestures through your webcam. Everything runs in the browser: hand tracking, gesture recognition and rendering. Your video never leaves your device.

**Live: [salma-louhichi.github.io/Palmorrery](https://salma-louhichi.github.io/Palmorrery/)**

[![npm: @palmorrery/gesture-engine](https://img.shields.io/npm/v/@palmorrery/gesture-engine?label=%40palmorrery%2Fgesture-engine)](https://www.npmjs.com/package/@palmorrery/gesture-engine) [![CI](https://github.com/Salma-Louhichi/Palmorrery/actions/workflows/ci.yml/badge.svg)](https://github.com/Salma-Louhichi/Palmorrery/actions/workflows/ci.yml)

![Palmorrery: a hand spreads the solar system apart, rotates it, then moves through the Milky Way, the Earth and the Sun](docs/demo.gif)

> Status: gestures, real NASA orbits, the Moon and eclipses, replay testing, Web Worker tracking, gestures you teach it yourself, and browser tests on every deploy are done. Classroom mode is live too. What's left is in [PLAN.md](PLAN.md).

Your webcam feed sits behind the scene and your hand skeleton is drawn on top of it, so you can see exactly where your fingers are. There are four models to explore, each made of tens of thousands of particles:

1. **Solar System.** The Sun, eight planets and the Moon, placed where they really are on any date from 1800 to 2050.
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
| Twist your fist     | Travel in time (Solar System)               |
| Point               | Inspect the part under your fingertip       |
| Pinch               | Grab a part and pull it out; it follows you |
| Peace sign          | Next model                                  |
| Two hands           | Zoom                                        |

### Time travel and eclipses

The date under the Solar System can be changed four ways: the **date picker**, **Now** (or `N`), the **Events** menu, and the fist twist. The Events menu goes to the Apollo 11 landing, Voyager 1's launch, Mars's closest approach in 60,000 years (2003), the 2020 Jupiter–Saturn conjunction, and the **next solar and lunar eclipses**, which are worked out in the browser, not typed in. Going there pauses time and flies the camera over. At an eclipse, the Moon sits exactly between Earth and the Sun (or behind Earth), because every body is placed in its real direction; only distances and sizes are squeezed. Whenever the date is within a day of an eclipse or one of those events, a caption names it, even while scrubbing.

**Twisting your fist.** Make a fist and turn it like a dial: clockwise (as you see it on screen) moves forward in time, anticlockwise goes back, and the further you turn, the faster it goes, from 1 day to 10 years per second. The turn is measured from where your fist closed, so a fist that is already tilted does nothing. It starts at 25°, because a fist held still rolls by up to 6° and a fist moved around by up to 19° in the [recorded sessions](docs/benchmarks.md). Planet positions are most accurate between 1800 and 2050.

### Teach your own gestures

**Teach a gesture…** (under the gesture list, or `?train`) lets anyone add a sign in about 20 seconds:

1. **Pick what it does** from picture cards: next or previous model, play or pause, back to today, labels, tour, reset view, or recitation.
2. **Show your sign.** The panel shows your camera with the hand's skeleton on it, counts down, and fills a ring while it records for 3 seconds.
3. **Do anything else** for 3 seconds, so the app learns what _isn't_ the sign.
4. **Try it** live before saving: a bar fills when the app recognises it, and a warning appears if it looks like one of the app's own signs.

Two models train side by side on 80 % of each gesture's frames and are tested on the other 20 %; the better one is picked, and the comparison and confusion matrix are one tap away:

- a **k-nearest-neighbours** classifier, which is ready at once;
- a small **neural network** in TensorFlow.js (78 → 64 → 32 → classes), which trains in a few seconds and is downloaded only when this panel trains it.

Saved gestures fire their action after being held for 0.4 s, and they are kept in IndexedDB, in this browser only. Export and import them as JSON.

Each hand becomes 78 numbers that ignore position, size and rotation: every landmark in the hand's own frame, finger extension, fingertip spacing, and which way the hand points on screen (so thumbs-up and thumbs-down differ). Tested on the four real sessions (trained on three, tested on the fourth), the learned models match the hand-tuned rules: **k-NN 92.6 %, neural network 92.4 %, rules 92.3 %** ([benchmarks](docs/benchmarks.md#learned-gestures)).

### Classroom mode

**Classroom** (in the panel) → **Start a class** gives a code like `ORB-7K2-QXM`, a link and a QR code. Students scan it, open the link or type the code, and their screen follows the teacher's live: model, explode, rotation, camera, selection and date.

- **Raise hand, then take the wheel.** A student's raised hand shows on the teacher's screen with **Give control**. That student's view then drives everyone's, the teacher's included, until the teacher presses **Take back** (or the student leaves).
- **Pointers.** Students' pointers show on the teacher's screen with their names, and the teacher's pointer (mouse, or hand cursor with the camera on) shows on every student's screen. Each pointer fades after 3 s without moving.

- **Only the view travels, never video.** Each update is a JSON message of about 200 bytes, sent 15 times a second. Viewers ease towards it, so motion looks smooth at 60 fps.
- **Browser to browser.** The view goes over WebRTC data channels. The free [PeerJS](https://peerjs.com) server only introduces the browsers, and there is no server of our own to run.
- **Checked on arrival.** Every message is validated against Zod schemas in [`packages/protocol`](packages/protocol/src/index.ts): versioned, size-limited, with finite numbers and bounded ranges. Late messages are dropped by sequence number. The host rate-limits raised hands and pointers, only accepts views from the student it gave control to, and caps a class at 60.
- **It recovers.** A viewer whose connection drops reconnects with exponential backoff (1, 2, 4, 8, then 15 s) and picks the view up again. If the teacher's page reloads, viewers wait and rejoin. When the class ends, viewers are told.
- **Tested.** Host and viewer logic is unit-tested over an in-memory network: joining, flooding, late messages, reconnecting, a full room, handing over and taking back control, and pointers. In CI, a Playwright test runs a teacher and a student in two browsers through the real PeerJS server: following, the QR code, pointers, and the student driving the teacher's screen.

### Mouse, trackpad and touch (like a map)

| Input                                    | Action                                   |
| ---------------------------------------- | ---------------------------------------- |
| Drag                                     | Move the view                            |
| Right-drag, or Ctrl/Shift + drag         | Rotate and tilt                          |
| Wheel or trackpad pinch                  | Zoom towards the cursor                  |
| Double-click / Shift + double-click      | Zoom in / out on that point              |
| One finger / two fingers (touch screens) | Move / zoom and rotate                   |
| Click a part                             | Pull it out (click again to put it back) |
| `+` `−` and the compass button           | Zoom and reset the view                  |

The camera button under the zoom controls switches between mouse and hand at any time, and the help in the panel follows.

Keys: `1`–`4` jump to a model, `N` back to today, arrows pan (`Shift` + arrows rotate), `+` `−` zoom, `T` guided tour, `M` recitation, `C` captions, `Space` pause time, `L` labels, `R` reset view, `Esc` put everything back. Deep links: `?mode=mouse&model=4&explode=1`.

Each model remembers where you left the camera (zoom, pan and angle), even after a reload. The compass button or `R` puts it back to the default view.

### English, French and Arabic

The whole interface speaks **English, French and Arabic**, down to the planet facts and the error messages. The buttons on the welcome card and in the panel change it, and `?lang=fr` or `?lang=ar` in a link sets it. Until someone chooses, the page uses the browser's language if that is French or Arabic, then the language of the country, guessed from the time zone: Tunisia gives French, Saudi Arabia gives Arabic. When the country decided, a notice says so and offers English. `?country=TN` shows what a visitor there would get. In Arabic the page is laid out from right to left.

### Quran recitation and captions

Turning on **Quran recitation** plays verses that speak about the model on screen, recited by Mishary Alafasy. For example, it plays _"all [heavenly bodies] in an orbit are swimming"_ (21:33) for the Solar System, _"We are [its] expander"_ (51:47) for the Milky Way, and _"made the sun a burning lamp"_ (71:16) for the Sun. Switching models switches the verses.

**CC** shows each verse as it is recited, in Uthmani Arabic with a translation underneath. The captions use the interface's language if it was chosen, or is French or Arabic. Otherwise the translation language is chosen from where the visitor is:

1. `?country=XX` in the URL, for testing (for example `?country=TN` gives French and `?country=SA` gives Arabic only).
2. The browser's time zone (Africa/Tunis gives French), then the region in the browser language.

No server is asked where the visitor is. (A host with a geolocation service can plug one in with `VITE_GEO_URL`; GitHub Pages has none.)

Languages: Arabic, English, French (also used for the Maghreb), German, Spanish, Turkish, Urdu and Indonesian. A language picked by hand is saved and always wins over detection.

Verse text, translations and audio come from the free [alquran.cloud](https://alquran.cloud) API. They are fetched only after recitation is turned on, never typed into the code.

Each gesture in the panel is acted out by a small animated gold hand. The hand is built from the same 21 landmarks MediaPipe returns, and a test runs every demo pose through the real classifier. That way the demos can't show a gesture the app wouldn't recognise.

## How it works

```
┌──────────────────────────────────── Browser ─────────────────────────────────────┐
│                                                                                  │
│  Webcam ──ImageBitmap──► Web Worker: MediaPipe HandLandmarker (WASM + GPU)       │
│                                │ 21 landmarks per hand                           │
│                                ▼                                                 │
│               @palmorrery/gesture-engine  (pure TS, no DOM)                      │
│        features → rules → debounce → One Euro filter      k-NN ◄── your gestures │
│                                │ gestures                  (or TF.js MLP, lazy)  │
│                                ▼                                                 │
│        GestureController ── intents ──►  Three.js Stage ◄── mouse, keys, touch   │
│        (explode, rotate, zoom, pull,       4 particle models                     │
│         time scrub)                         ▲                                    │
│                                             │ positions for the date             │
│                               @palmorrery/orbital (JPL elements, Moon, eclipses) │
│                                                                                  │
│  Classroom ◄── @palmorrery/protocol (Zod) ──► WebRTC data channel ──► students   │
└──────────────────────────────────────────────────────────────────────────────────┘
```

- **`packages/gesture-engine`** ([on npm](https://www.npmjs.com/package/@palmorrery/gesture-engine): `npm install @palmorrery/gesture-engine`): pure TypeScript with no DOM or WebGL dependencies. It turns raw landmarks into stable gestures:
  - **Invariant features.** Finger extension comes from joint angles and reach ratios, so it doesn't change with hand position, size or 3D rotation (this is tested).
  - **Rule-based classifier** with **hysteresis** for pinch, so it doesn't flicker at the threshold.
  - **Debouncing.** A gesture must be held for 120 ms before it counts.
  - **One Euro filter** (Casiez et al., CHI 2012). It removes jitter when your hand is still and adds very little lag when it moves.
  - **Replay testing.** Sessions recorded from a real webcam (only the 21 landmarks per hand, no video) are replayed through the engine in CI and scored frame by frame against what the person was asked to do. On four real sessions, the engine reports the asked gesture in **93.6 %** of frames and always shows the gestures in the asked order; see [benchmarks](docs/benchmarks.md). Open the app with `?record` to record one with guided prompts; see [`test/recordings`](packages/gesture-engine/test/recordings/README.md).
- **`packages/orbital`**: planet positions for any date, from JPL's Keplerian elements (Standish, valid 1800–2050). It turns the date into Julian centuries, works out each element from its value at J2000 plus its rate of change, solves Kepler's equation with Newton–Raphson (to 1e-8, tested up to e = 0.999), and rotates the orbit into the J2000 ecliptic frame. The scene draws each planet's real ellipse and inclination, with distances compressed so everything fits on screen. See [accuracy](#orbit-accuracy).
  The **Moon** uses the main 52 terms of Meeus's lunar theory (ELP-2000/82) with ΔT, rotated to the same J2000 frame. **Eclipses** are found from those positions alone: at every new and full moon, the finder looks at how close the Sun and Moon (or the Moon and Earth's shadow) pass, compared with their apparent sizes and the Moon's parallax. See [Moon and eclipse accuracy](#moon-and-eclipse-accuracy).
- **`apps/web`**: the Vite app. Landmarks are mapped through the same `object-fit: cover` transform as the mirrored video, so the drawn skeleton and the cursor sit exactly on your real hand. Pull-out works by casting a ray from the camera through your pinch point and moving the part along it. MediaPipe is **lazy-loaded** only when the camera starts, and its WASM and model are **self-hosted**, so the site makes no third-party requests unless you turn on the recitation.

More on how the parts fit together in [docs/architecture.md](docs/architecture.md), and why they were chosen in [docs/decisions](docs/decisions).

### Performance

On an Apple M1 MacBook Air in Chrome, with its real webcam (details and method in [benchmarks](docs/benchmarks.md#rendering-and-hand-tracking-speed)):

| Measure                                                     |                    Result |
| ----------------------------------------------------------- | ------------------------: |
| Camera capture → on screen, p50 / p95 (real webcam)         |             65 ms / 83 ms |
| Frame rate while tracking a hand                            | 60 fps, frame p95 17.6 ms |
| Hand-tracking inference, in a Web Worker on the GPU         |     33 ms p50 (45 ms p95) |
| Most particles at a steady 60 fps (`?stress=`)              |                   447,000 |
| Lighthouse (mobile): performance, a11y, best practices, SEO |      95 · 100 · 100 · 100 |
| JS and CSS to start, gzipped (budget 250 KB)                |                    181 KB |

On slow devices the scene is drawn at a lower resolution, one step at a time, until it is smooth; a step that doesn't help is undone.

Hand tracking runs in a **Web Worker**: the page sends each camera frame as an `ImageBitmap` the moment it arrives, the worker runs MediaPipe on its own GPU context, and frames that arrive while it is busy are dropped rather than queued. If the worker can't start, it falls back to the main thread (`?tracking=main` forces that, for comparison). The live readout under the gesture panel shows fps, frame time, inference and camera-to-scene latency; `?bench` measures for 10 s and prints a report.

### Orbit accuracy

The tests compare 80 positions (8 planets × 10 dates between 1810 and 2049) with **NASA JPL Horizons**. The Horizons data was fetched once by [`packages/orbital/scripts/fetch-horizons.mjs`](packages/orbital/scripts/fetch-horizons.mjs) and committed, so CI runs offline. Worst error measured:

| Planet  | Longitude | Latitude | Distance   |
| ------- | --------- | -------- | ---------- |
| Mercury | 17″       | 2″       | 1,400 km   |
| Venus   | 19″       | 1″       | 3,700 km   |
| Earth   | 15″       | 3″       | 5,800 km   |
| Mars    | 50″       | 1″       | 26,000 km  |
| Jupiter | 419″      | 8″       | 544,000 km |
| Saturn  | 611″      | 20″      | 1.8 M km   |
| Uranus  | 85″       | 3″       | 1.2 M km   |
| Neptune | 45″       | 1″       | 870,000 km |

That is at worst about 0.17° on the sky, on the same order as the errors JPL publishes for these elements. Jupiter and Saturn are the furthest off because the simple elements leave out how the two pull on each other.

### Moon and eclipse accuracy

- **Moon:** at 24 dates from 1900 to 2049, within **25″** in longitude, **36″** in latitude and **18 km** in distance of JPL Horizons. The Moon is 1,870″ wide.
- **Eclipses:** from 2017 to 2028, the finder returns exactly the **54 eclipses** in NASA's Five Millennium Canon (Espenak and Meeus), none missing and none extra. Each has the right type (total, annular, partial or penumbral), and each is within **5 minutes** of NASA's time of greatest eclipse. The 2023 hybrid eclipse comes out total, as it was at greatest eclipse.

## Design decisions

- **Rules, not a neural network, for the built-in gestures.** The five hand shapes are separable by finger angles that don't depend on hand size, position or rotation. Rules need no training data, can be explained one line at a time and are unit-tested pose by pose. Machine learning is kept for gestures people train themselves.
- **A One Euro filter for smoothing.** A moving average lags when the hand moves; a Kalman filter needs a motion model and tuning. The One Euro filter adapts its cutoff to speed, so it is steady when still and quick when moving, with two parameters.
- **The gesture engine knows nothing about the browser.** It takes landmark arrays and returns states. That makes every part of it testable in Node, lets recorded sessions replay through it in CI, and makes it publishable on its own.
- **Recordings store landmarks, never video.** 63 numbers per hand per frame: private, small enough to commit, and replayed exactly the same way every run.
- **Data sets the thresholds.** The 25° start of the fist twist comes from how much a still and a moving fist roll in real sessions. When a pinch seemed to flicker, the recording showed the thumb really let go, so the thresholds stayed as they were ([benchmarks](docs/benchmarks.md)).
- **Keplerian elements, not a full ephemeris.** JPL's DE440 files are megabytes; the Standish elements are 8 rows of numbers. Their worst error (0.17°) is far below what the scene can show, and committed Horizons fixtures prove it offline in CI.
- **True directions, squeezed distances.** Real distances would make the inner planets invisible. Compressing each body's distance from its centre, but never its direction, keeps every alignment true: conjunctions and eclipses look right on screen.
- **Eclipses are computed, not listed.** A table would cover a fixed range and prove nothing. Finding them from the Sun and Moon positions, then checking against NASA's catalogue, tests the whole chain.
- **k-NN first, a neural network second, measured on the same held-out data.** k-NN needs no training step, so the panel is useful the moment the last sample is recorded; the network is there to compare, and it wins only when there are many gestures or many samples. Neither beats the other by more than a point on real sessions.
- **The test set is the end of each recording, not random frames.** Neighbouring frames are near-copies, so a random split puts the same pose in both sets and reports a flattering accuracy.
- **The small network runs on the CPU, not WebGL.** With about 7,500 weights, a WebGL prediction is mostly spent uploading the input and reading the answer back: 8.5 ms a frame, against 0.1 ms in plain JavaScript.
- **WebRTC for the classroom, not a WebSocket server.** A server would relay every update and need an account, hosting and upkeep. Peer-to-peer data channels send the view straight between browsers. The cost: a public signalling server with no uptime promise, and a teacher's upload that grows with the class (about 3 KB/s per student, fine for a classroom). Past that, a Cloudflare Durable Object relay is the next step.
- **Video stays on the device.** MediaPipe runs in the browser from self-hosted files and is only downloaded when the camera starts. The site is static files on GitHub Pages: no server of ours sees anything.
- **Static hosting on GitHub Pages.** The app needs no server, so static files are enough. Pages costs nothing for a public repository and has no build credits to run out. That's why the site left Netlify, whose credit plan paused deploys. The cost: no custom headers, so the security policy lives in a `<meta>` tag, and no geolocation, so the caption language comes from the browser's time zone.
- **The English text is the translation key, checked by the compiler.** `t('Start camera')` only compiles if French has that text, and Arabic must have everything French has, so a missing translation fails the type check instead of showing up on screen. Each language is its own file (about 12 KB), loaded only when used. Changing language reloads the page and returns to the same model: simpler than redrawing every panel, at the cost of a short wait.
- **Every deploy is tested where it runs.** The build stamps its commit into `version.json`. CI deploys the exact build that passed, waits until the live site serves that commit, and runs the browser tests against it.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # lint + typecheck + tests + build
npm run e2e        # browser tests (Playwright) against a preview of the build
```

The camera only works on `localhost` or over HTTPS.

## Quality

- TypeScript in strict mode (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)
- Vitest unit tests with **≥ 90% coverage enforced** on the packages
- GitHub Actions runs lint, format check, typecheck, coverage, build and Playwright browser tests on every push and PR
- Build → test → deploy → test again: only a build that passed every check is deployed to GitHub Pages, then the same browser tests run against the live site once it serves that commit
- Security: a strict Content Security Policy (no eval; only this site plus the three services used on demand) in the built page itself, so the browser tests run under exactly the live policy and fail on any violation
- Installable, and works offline after the first visit: a service worker built with the exact file list of each deploy; MediaPipe's 17 MB are cached only once the camera is used
- Accessibility: WCAG 2.1 AA checked by axe-core on every screen in CI; everything works with mouse and keyboard; with `prefers-reduced-motion`, time starts paused, nothing spins or twinkles, and the camera jumps instead of gliding

## Tech

TypeScript · Three.js · MediaPipe Tasks Vision · TensorFlow.js · WebRTC (PeerJS) · Zod · Vite · Vitest · Playwright · ESLint · Prettier · GitHub Actions · GitHub Pages

## License

MIT

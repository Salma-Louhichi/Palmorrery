# Architecture

Palmorrery is a static site. Everything, from finding the hand to training a gesture, runs in the visitor's browser. This page shows how the parts fit together; the reasons behind the main choices are in [decisions](decisions), and the measurements in [benchmarks](benchmarks.md).

## The parts

```mermaid
flowchart LR
  subgraph packages [Packages: plain TypeScript, no browser needed]
    GE[gesture-engine<br/>landmarks → gestures]
    OR[orbital<br/>date → positions, eclipses]
    PR[protocol<br/>classroom messages]
  end
  subgraph web [apps/web]
    TR[tracking<br/>camera + worker]
    CO[controller<br/>gesture → action]
    TE[training<br/>teach a gesture]
    SC[scene<br/>Three.js models]
    MU[multiplayer<br/>classroom]
    UI[ui<br/>panel and controls]
  end
  TR --> GE --> CO --> SC
  GE --> TE
  OR --> SC
  PR --> MU
  MU <--> SC
  UI --> SC
```

The three packages know nothing about the page, the camera or Three.js. That is what lets them be tested in Node against recorded hands and NASA data, and why `gesture-engine` can be [published on its own](https://www.npmjs.com/package/@palmorrery/gesture-engine).

## From the camera to the screen

```mermaid
sequenceDiagram
  participant Cam as Camera
  participant Page as Page (60 fps)
  participant W as Worker
  Cam->>Page: new video frame
  alt worker is free
    Page->>W: the frame (transferred, not copied)
    W->>W: MediaPipe finds 21 points
    W-->>Page: hand landmarks
  else worker is busy
    Page->>Page: skip this frame
  end
  Page->>Page: gesture engine → controller → draw
```

- **One frame at a time.** A frame that arrives while the model is busy is dropped, so there is never a queue and the hand on screen is never further behind than one inference.
- **The page never waits for the model.** It draws at its own rate with the newest result it has.
- **If the worker can't start,** the model runs on the page itself, with the same interface.

Inside the engine, each frame goes through: finger angles and distances that don't depend on the hand's position or size → rules that name the gesture → a short hold before a gesture counts → One Euro filters for the moving values.

## Who steers

Four things can move the scene: the hand, the mouse or touch, the guided tour, and a classroom. They all call the same methods on `Stage`, which owns the camera and the models. Within hand control, one sign never does two things:

- gestures the visitor taught stay quiet while the built-in peace sign is showing;
- nothing steers while the trainer is recording or trying a sign;
- turning the camera off releases anything the hand was holding.

## Classroom

```mermaid
flowchart LR
  T[Teacher] -- "view, 15 times a second" --> S1[Student]
  T --> S2[Student]
  S1 -. "raise hand, pointer" .-> T
  P[(PeerJS server)] -. introduces them .- T
  P -.- S1
  P -.- S2
```

The teacher's browser is the authority: it decides who drives, and accepts views only from that student. Every message is checked against a schema on arrival, late ones are dropped, and chatty ones are rate-limited.

## What is kept, and where

| What                              | Where                      |
| --------------------------------- | -------------------------- |
| Gestures you taught (hand points) | IndexedDB, this browser    |
| Languages, camera angles          | localStorage, this browser |
| The app itself, for offline use   | service worker cache       |
| Video                             | nowhere                    |

## From a commit to the live site

Lint, types, unit tests, browser tests, accessibility, security policy and size budgets run on every push. The exact build that passed is deployed to GitHub Pages, and the browser tests then run again on the live site.

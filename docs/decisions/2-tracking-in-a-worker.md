# 2. Hand tracking in a worker

**Decision.** MediaPipe runs in a Web Worker. The page sends it the newest camera frame whenever it is free, and drops the others.

**Why.** With a real webcam the model takes about 33 ms, two frames at 60 fps. On the page's own thread, every camera frame would stall drawing and input. In the worker, the scene stays at 60 fps and only the hand updates more slowly.

**Cost.** More moving parts: a message protocol, a fallback for when the worker can't start, and different worker types in development and production, because the security policy forbids `eval`. On a fast machine with a light model the worker brings little.

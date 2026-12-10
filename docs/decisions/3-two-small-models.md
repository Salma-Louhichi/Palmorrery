# 3. Two small models, compared on the visitor's own data

**Decision.** "Teach a gesture" trains k-nearest-neighbours and a small neural network side by side, tests both on frames they haven't seen, and picks the better. A tie goes to k-nearest-neighbours.

**Why.** A few seconds of recording is very little data, where the simple method is often as good, and it is ready at once. Comparing on the visitor's own recording is more honest than choosing for everyone in advance. The test frames come from the end of the recording, not from a random draw, because neighbouring frames are near-copies and would flatter the score.

**Cost.** TensorFlow.js is a large download (132 KB gzipped), so it is fetched only when someone trains. The score still comes from one sitting: a different light or angle later can do worse, which is why there is a live "Try it" step.

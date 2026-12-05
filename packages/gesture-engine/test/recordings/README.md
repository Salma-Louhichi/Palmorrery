# Recorded sessions

Real webcam sessions for the replay tests. Each `.json` file here is replayed through the
gesture engine in CI, and must stay above the accuracy threshold in `../replay.test.ts`.

To add one:

1. `npm run dev`, open http://localhost:5173/?record and start the camera.
2. Press **Record** and follow the prompts (about 30 seconds).
3. Move the downloaded `session-….json` into this folder.
4. Run `npm test`. The file keeps only hand landmarks (21 points per hand) and the prompt
   times: no video or image.

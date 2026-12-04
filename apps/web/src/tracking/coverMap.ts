export interface Size {
  width: number;
  height: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

/**
 * Maps normalized video coordinates (MediaPipe landmarks, [0,1]) to screen pixels for a video
 * shown with `object-fit: cover` and mirrored horizontally (a selfie view). This keeps the
 * drawn skeleton and the cursor exactly on top of the user's real hand in the background video.
 */
export function coverMap(
  video: Size,
  view: Size,
  mirror = true,
): (p: { x: number; y: number }) => ScreenPoint {
  const vw = Math.max(video.width, 1);
  const vh = Math.max(video.height, 1);
  const scale = Math.max(view.width / vw, view.height / vh);
  const w = vw * scale;
  const h = vh * scale;
  const ox = (view.width - w) / 2;
  const oy = (view.height - h) / 2;
  return (p) => ({ x: ox + (mirror ? 1 - p.x : p.x) * w, y: oy + p.y * h });
}

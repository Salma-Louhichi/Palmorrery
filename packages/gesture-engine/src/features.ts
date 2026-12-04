import { FINGERS, LANDMARK_COUNT, LM } from './landmarks';
import type { HandFeatures, Landmarks, Vec3 } from './types';
import { distance, dot, mean, normalize, remap01, sub } from './vec';

function at(lm: Landmarks, i: number): Vec3 {
  const p = lm[i];
  if (!p) throw new RangeError(`Missing landmark ${i}`);
  return p;
}

/**
 * Extension of one finger in [0,1], combining two cues:
 * - straightness: angle between the proximal bone (MCP→PIP) and the rest of the finger (PIP→TIP)
 * - reach: how far the tip is from the wrist compared with the knuckle
 * Both are ratios/angles, so the result does not depend on hand position, size or orientation.
 */
export function fingerExtension(
  lm: Landmarks,
  finger: readonly [number, number, number, number],
): number {
  const [mcpI, pipI, , tipI] = finger;
  const wrist = at(lm, LM.WRIST);
  const mcp = at(lm, mcpI);
  const pip = at(lm, pipI);
  const tip = at(lm, tipI);

  const straightness = dot(normalize(sub(pip, mcp)), normalize(sub(tip, pip)));
  const byAngle = remap01(straightness, -0.2, 0.85);

  const reach = distance(wrist, tip) / Math.max(distance(wrist, mcp), 1e-9);
  const byReach = remap01(reach, 1.1, 1.7);

  return (byAngle + byReach) / 2;
}

export function palmSize(lm: Landmarks): number {
  return Math.max(distance(at(lm, LM.WRIST), at(lm, LM.MIDDLE_MCP)), 1e-9);
}

export function extractFeatures(lm: Landmarks): HandFeatures {
  if (lm.length < LANDMARK_COUNT) {
    throw new RangeError(`Expected ${LANDMARK_COUNT} landmarks, got ${lm.length}`);
  }
  const size = palmSize(lm);
  const [f0, f1, f2, f3] = FINGERS;
  const fingers = [
    fingerExtension(lm, f0),
    fingerExtension(lm, f1),
    fingerExtension(lm, f2),
    fingerExtension(lm, f3),
  ] as const;

  const thumbReach = distance(at(lm, LM.THUMB_TIP), at(lm, LM.INDEX_MCP)) / size;
  const thumb = remap01(thumbReach, 0.3, 0.8);

  const pinchDistance = distance(at(lm, LM.THUMB_TIP), at(lm, LM.INDEX_TIP)) / size;
  const fingerMean = (fingers[0] + fingers[1] + fingers[2] + fingers[3]) / 4;
  const openness = 0.8 * fingerMean + 0.2 * thumb;

  const up = sub(at(lm, LM.MIDDLE_MCP), at(lm, LM.WRIST));
  const roll = Math.atan2(up.x, -up.y);

  const palmCenter = mean(
    [LM.WRIST, LM.INDEX_MCP, LM.MIDDLE_MCP, LM.RING_MCP, LM.PINKY_MCP].map((i) => at(lm, i)),
  );

  return {
    fingers,
    thumb,
    pinchDistance,
    openness,
    roll,
    palmCenter,
    indexTip: at(lm, LM.INDEX_TIP),
    pinchPoint: mean([at(lm, LM.THUMB_TIP), at(lm, LM.INDEX_TIP)]),
    palmSize: size,
  };
}

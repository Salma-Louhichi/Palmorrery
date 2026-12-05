import { HAND_CONNECTIONS } from '@palmorrery/gesture-engine';
import { DEMO_STILL, demoFrame, handLandmarks, type DemoName } from './handModel';

const SVG = 'http://www.w3.org/2000/svg';
const NAMES: readonly DemoName[] = ['open', 'fist', 'tilt', 'point', 'pinch', 'peace', 'two-hands'];
const isDemo = (v: string | undefined): v is DemoName => NAMES.includes(v as DemoName);

interface Item {
  name: DemoName;
  bones: SVGPathElement;
  joints: SVGPathElement;
  cursor: SVGCircleElement;
  /** Each demo starts at a different point so they don't move in lockstep. */
  offset: number;
}

const f = (n: number) => n.toFixed(3);

export interface DemoPaths {
  bones: string;
  joints: string;
  /** The app's own cursor: a ring on the pointing fingertip, a dot on a closed pinch. */
  cursor: { x: number; y: number; kind: 'ring' | 'dot' } | null;
}

/** SVG path data for the bones and the joints of every hand in a demo frame. */
export function demoPaths(name: DemoName, t: number): DemoPaths {
  let bones = '';
  let joints = '';
  let cursor: DemoPaths['cursor'] = null;
  for (const h of demoFrame(name, t)) {
    const pts = handLandmarks(h.params).map((p) => ({
      x: (h.mirror ? -p.x : p.x) * h.scale + h.dx,
      // Smaller hands are lifted so they stay centred in the icon.
      y: p.y * h.scale + h.dy - (1 - h.scale) * 0.9,
    }));
    for (const [a, b] of HAND_CONNECTIONS) {
      const p = pts[a];
      const q = pts[b];
      if (p && q) bones += `M${f(p.x)} ${f(p.y)}L${f(q.x)} ${f(q.y)}`;
    }
    for (const p of pts) joints += `M${f(p.x)} ${f(p.y)}h0`;
    const thumbTip = pts[4];
    const indexTip = pts[8];
    if (name === 'point' && indexTip) cursor = { ...indexTip, kind: 'ring' };
    if (name === 'pinch' && h.params.pinch > 0.85 && thumbTip && indexTip) {
      cursor = { x: (thumbTip.x + indexTip.x) / 2, y: (thumbTip.y + indexTip.y) / 2, kind: 'dot' };
    }
  }
  return { bones, joints, cursor };
}

/**
 * Animated gold hand skeletons next to each gesture in the legend, acting the gesture out.
 * Any element with `data-demo="pinch"` (or open, fist, tilt, point, peace, two-hands) gets one.
 */
export class HandDemos {
  private readonly items = new Map<Element, Item>();
  private readonly visible = new Set<Element>();
  private raf = 0;
  private last = 0;

  constructor(root: ParentNode = document) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) this.visible.add(e.target);
        else this.visible.delete(e.target);
      }
      if (!still && this.visible.size && !this.raf) this.raf = requestAnimationFrame(this.tick);
    });

    root.querySelectorAll<HTMLElement>('[data-demo]').forEach((el, i) => {
      const name = el.dataset.demo;
      if (!isDemo(name)) return;
      const svg = document.createElementNS(SVG, 'svg');
      svg.setAttribute('viewBox', '-1.12 -2.12 2.24 2.24');
      svg.setAttribute('aria-hidden', 'true');
      const bones = document.createElementNS(SVG, 'path');
      bones.setAttribute('class', 'bones');
      const joints = document.createElementNS(SVG, 'path');
      joints.setAttribute('class', 'joints');
      const cursor = document.createElementNS(SVG, 'circle');
      svg.append(bones, joints, cursor);
      el.replaceChildren(svg);
      const item = { name, bones, joints, cursor, offset: i * 0.37 };
      this.items.set(el, item);
      this.draw(item, still ? DEMO_STILL[name] : item.offset);
      observer.observe(el);
    });
  }

  private draw(item: Item, t: number): void {
    const { bones, joints, cursor } = demoPaths(item.name, t);
    item.bones.setAttribute('d', bones);
    item.joints.setAttribute('d', joints);
    item.cursor.setAttribute('class', cursor ? `cursor ${cursor.kind}` : 'cursor');
    item.cursor.setAttribute('cx', f(cursor?.x ?? 0));
    item.cursor.setAttribute('cy', f(cursor?.y ?? 0));
    item.cursor.setAttribute('r', cursor?.kind === 'dot' ? '0.16' : '0.2');
  }

  private readonly tick = (now: number): void => {
    this.raf = 0;
    if (!this.visible.size) return;
    // About 30 fps is plenty for small icons.
    if (now - this.last > 33) {
      this.last = now;
      for (const el of this.visible) {
        const item = this.items.get(el);
        if (item) this.draw(item, now / 1000 + item.offset);
      }
    }
    this.raf = requestAnimationFrame(this.tick);
  };
}

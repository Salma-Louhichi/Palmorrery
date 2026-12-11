import * as THREE from 'three';
import { t, type Message } from '../../i18n';

export interface PartInfo {
  summary: string;
  stats?: ReadonlyArray<readonly [string, string]>;
}

/** What a model says about a part, in English; `translated` puts it in the visitor's language. */
export interface PartText {
  name: Message;
  info: { summary: Message; stats?: ReadonlyArray<readonly [Message, Message]> };
}

export const translated = ({ name, info }: PartText): Pick<Part, 'name' | 'info'> => ({
  name: t(name),
  info: {
    summary: t(info.summary),
    ...(info.stats ? { stats: info.stats.map(([k, v]) => [t(k), t(v)] as const) } : {}),
  },
});

/** Something the user can point at, select and pull out. */
export interface Part {
  id: string;
  name: string;
  info: PartInfo;
  /**
   * The object moved when the part is pulled out. The Stage owns its scale, and adds the
   * pull-out offset after the model has set its position, so it must not be rotated itself
   * (rotate its children instead).
   */
  object: THREE.Object3D;
  /** Point (object space) where the part "is": used for labels, picking and pulling. */
  center: THREE.Vector3;
  /** Approximate radius (object space). */
  radius: number;
  /** Direction of the label from the part, in screen degrees (0 = right, 90 = up). */
  labelAngle?: number;
}

export interface UpdateContext {
  dt: number;
  /**
   * Seconds of ambient motion (slow spins) this frame: dt, or 0 when the visitor asks for
   * reduced motion. Anything the visitor drives uses dt.
   */
  spin: number;
  /** Wall-clock seconds. */
  time: number;
  /** Exploded view amount, 0–1. */
  explode: number;
  /** Simulation days since J2000 (used by the Solar System). */
  simDays: number;
}

/** A model's name, and how to build it: models are built when first shown. */
export interface ModelEntry {
  id: string;
  title: Message;
  build(): Model;
}

export interface Model {
  id: string;
  title: string;
  subtitle: string;
  root: THREE.Group;
  parts: Part[];
  /** All particle materials, so the Stage can fade, animate and resize them. */
  materials: THREE.ShaderMaterial[];
  /** Sprite and line materials with their base opacity, for fading. */
  faders: Array<{ material: THREE.Material; opacity: number }>;
  defaultExplode: number;
  /** Explode amount used by the guided tour. */
  tourExplode: number;
  view: { distance: number; elevation: number };
  usesTime: boolean;
  /** Sets base positions of parts for this frame. */
  update(ctx: UpdateContext): void;
}

/** Collects materials from a points/sprite/line tree. */
export function collectMaterials(root: THREE.Object3D): Pick<Model, 'materials' | 'faders'> {
  const materials: THREE.ShaderMaterial[] = [];
  const faders: Model['faders'] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Points && o.material instanceof THREE.ShaderMaterial) {
      materials.push(o.material);
    } else if (o instanceof THREE.Sprite || o instanceof THREE.Line) {
      const material = o.material as THREE.Material;
      faders.push({ material, opacity: material.opacity });
    }
  });
  return { materials, faders };
}

export const damp = (current: number, target: number, lambda: number, dt: number) =>
  THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * Math.max(dt, 0)));

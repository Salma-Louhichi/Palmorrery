import * as THREE from 'three';
import type { Body } from './bodies';

/** Small deterministic PRNG so every load looks the same (and screenshots are reproducible). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const vertexShader = /* glsl */ `
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uTime;
  uniform float uTwinkle;
  uniform float uMinSize;
  attribute float aScale;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float twinkle = 1.0 - uTwinkle + uTwinkle * (0.5 + 0.5 * sin(uTime * 1.7 + aScale * 53.0));
    // Perspective size, but never below uMinSize pixels: sub-pixel points look washed out.
    gl_PointSize = max(uSize * aScale * uPixelRatio * (300.0 / max(-mv.z, 0.001)), uMinSize * uPixelRatio);
    vColor = aColor;
    vAlpha = twinkle;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uOpacity;
  uniform float uFade;
  uniform float uGain;
  uniform float uSpark;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d);
    // Optional four-point sparkle (globular clusters, bright stars).
    float spikes = uSpark * (exp(-abs(p.x) * 40.0) + exp(-abs(p.y) * 40.0)) * smoothstep(0.5, 0.0, d);
    a = max(a * (1.0 - uSpark * 0.6), spikes);
    // White-hot centre gives each particle contrast against the dark background.
    float core = smoothstep(0.22, 0.0, d);
    vec3 color = mix(vColor, vec3(1.0), core * 0.55) * uGain;
    gl_FragColor = vec4(color, a * vAlpha * uOpacity * uFade);
  }
`;

export interface ParticleMaterialOptions {
  size: number;
  opacity?: number;
  twinkle?: number;
  /** Colour multiplier (1 = palette colour). */
  gain?: number;
  /** Smallest on-screen size in CSS pixels. */
  minSize?: number;
  /** 0–1: draw points as four-point sparkles. */
  spark?: number;
}

export function createParticleMaterial({
  size,
  opacity = 1,
  twinkle = 0.25,
  gain = 1.25,
  minSize = 1.1,
  spark = 0,
}: ParticleMaterialOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSize: { value: size },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uFade: { value: 1 },
      uTwinkle: { value: twinkle },
      uGain: { value: gain },
      uMinSize: { value: minSize },
      uSpark: { value: spark },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function makeGeometry(positions: Float32Array, colors: Float32Array, scales: Float32Array) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  g.computeBoundingSphere();
  return g;
}

const tmpColor = new THREE.Color();

function pick(palette: readonly string[], i: number): THREE.Color {
  return tmpColor.set(palette[Math.max(0, Math.min(palette.length - 1, i))] ?? '#ffffff');
}

/** Chooses a particle colour from the body's palette based on where it sits on the sphere. */
function surfaceColor(body: Body, lat: number, lon: number, rand: () => number): THREE.Color {
  const p = body.palette;
  switch (body.surface) {
    case 'banded': {
      const band = Math.sin(lat * 9 + Math.sin(lon * 3) * 0.3);
      return pick(p, band > 0.4 ? 0 : band > -0.2 ? 2 : band > -0.6 ? 1 : 3);
    }
    case 'earth': {
      if (Math.abs(lat) > 1.25) return pick(p, 3);
      const land =
        Math.sin(lon * 2.3 + 1) * Math.cos(lat * 3.1) + Math.sin(lon * 5.1 + lat * 4) * 0.45;
      return pick(p, land > 0.55 ? (rand() > 0.7 ? 2 : 1) : 0);
    }
    case 'sun':
      return pick(p, Math.floor(rand() * p.length));
    case 'rocky':
      if (body.id === 'mars' && Math.abs(lat) > 1.3) return pick(p, 3);
      return pick(p, Math.floor(rand() * Math.min(p.length, 3)));
    case 'icy':
      return pick(p, Math.floor(rand() * p.length));
  }
}

/** A sphere of particles, denser at the surface, coloured by the body's surface type. */
export function createBodyParticles(body: Body, seed: number): THREE.Points {
  const rand = mulberry32(seed);
  const count = Math.round(Math.min(9000, 600 + body.radius * body.radius * 420));
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const scales = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    // Uniform direction on a sphere.
    const u = rand() * 2 - 1;
    const lon = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const lat = Math.asin(u);
    // 80% of particles at the surface, the rest filling the inside.
    const r = body.radius * (rand() < 0.8 ? 0.94 + rand() * 0.06 : Math.cbrt(rand()));
    positions.set([r * s * Math.cos(lon), r * u, r * s * Math.sin(lon)], i * 3);
    const c = surfaceColor(body, lat, lon, rand);
    colors.set([c.r, c.g, c.b], i * 3);
    scales[i] = 0.5 + rand() * 0.7;
  }

  const size = body.surface === 'sun' ? 0.55 : 0.32;
  const material = createParticleMaterial({ size, twinkle: body.surface === 'sun' ? 0.45 : 0.2 });
  return new THREE.Points(makeGeometry(positions, colors, scales), material);
}

/** A flat annulus of particles (Saturn's rings). */
export function createRingParticles(body: Body, seed: number): THREE.Points | null {
  if (!body.ring) return null;
  const { inner, outer } = body.ring;
  const rand = mulberry32(seed);
  const count = 5000;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = inner + (outer - inner) * Math.sqrt(rand());
    // Cassini division: thin the particles in a gap near 80% of the ring width.
    if (Math.abs(r - (inner + (outer - inner) * 0.72)) < 0.12 && rand() > 0.15) {
      i--;
      continue;
    }
    const a = rand() * Math.PI * 2;
    positions.set([r * Math.cos(a), (rand() - 0.5) * 0.06, r * Math.sin(a)], i * 3);
    const c = pick(body.palette, Math.floor(rand() * body.palette.length));
    colors.set([c.r, c.g, c.b], i * 3);
    scales[i] = 0.35 + rand() * 0.5;
  }
  const material = createParticleMaterial({ size: 0.26, opacity: 0.85, twinkle: 0.1 });
  return new THREE.Points(makeGeometry(positions, colors, scales), material);
}

/** A dotted white orbit path (a unit circle in the XZ plane by default); scale it to size. */
export function createOrbitRing(points: readonly THREE.Vector3[] = unitCircle(540)): THREE.Points {
  const segments = points.length;
  const positions = new Float32Array(segments * 3);
  const colors = new Float32Array(segments * 3).fill(1);
  const scales = new Float32Array(segments).fill(1);
  points.forEach((p, i) => positions.set([p.x, p.y, p.z], i * 3));
  const material = createParticleMaterial({
    size: 0.1,
    opacity: 0.7,
    twinkle: 0,
    gain: 1,
    minSize: 1.6,
  });
  return new THREE.Points(makeGeometry(positions, colors, scales), material);
}

/** Points around a circle of radius 1 in the XZ plane. */
export function unitCircle(segments: number): THREE.Vector3[] {
  return Array.from({ length: segments }, (_, i) => {
    const a = (i / segments) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
  });
}

/** A thin continuous line under the dotted orbit, so the path reads even when zoomed out. */
export function createOrbitLine(
  points: readonly THREE.Vector3[] = unitCircle(256),
): THREE.LineLoop {
  return new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([...points]),
    new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
}

/** Background stars on a distant spherical shell. */
export function createStarfield(count = 4000, seed = 7): THREE.Points {
  const rand = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const tints = ['#ffffff', '#cfe0ff', '#ffe9c7', '#ffd2b0'];
  for (let i = 0; i < count; i++) {
    const u = rand() * 2 - 1;
    const a = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const r = 400 + rand() * 300;
    positions.set([r * s * Math.cos(a), r * u, r * s * Math.sin(a)], i * 3);
    const c = pick(tints, Math.floor(rand() * tints.length));
    colors.set([c.r, c.g, c.b], i * 3);
    scales[i] = 0.4 + rand() * rand() * 2.2;
  }
  const material = createParticleMaterial({
    size: 1.3,
    opacity: 0.75,
    twinkle: 0.5,
    gain: 1,
    minSize: 0.8,
  });
  return new THREE.Points(makeGeometry(positions, colors, scales), material);
}

/** A soft radial glow sprite (used around the Sun). */
export function createGlow(color: string, size: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color);
    g.addColorStop(0.25, `${color}88`);
    g.addColorStop(1, `${color}00`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.55,
    }),
  );
  sprite.scale.setScalar(size);
  return sprite;
}

export interface ShellOptions {
  /** Outer radius. */
  radius: number;
  /** Inner radius (particles fill between inner and outer). */
  inner?: number;
  count: number;
  palette: readonly string[];
  seed: number;
  /** Share of particles placed right at the outer surface (0–1). */
  surface?: number;
  /** Keep only one hemisphere: 1 = y >= 0, -1 = y <= 0. */
  hemisphere?: 1 | -1;
  size?: number;
  opacity?: number;
  twinkle?: number;
}

/** A spherical shell (or hemisphere) of particles, used for layered bodies. */
export function createShellParticles(o: ShellOptions): THREE.Points {
  const rand = mulberry32(o.seed);
  const inner = o.inner ?? 0;
  const surface = o.surface ?? 0.7;
  const positions = new Float32Array(o.count * 3);
  const colors = new Float32Array(o.count * 3);
  const scales = new Float32Array(o.count);
  for (let i = 0; i < o.count; i++) {
    let u = rand() * 2 - 1;
    if (o.hemisphere) u = Math.abs(u) * o.hemisphere;
    const lon = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const r =
      rand() < surface
        ? o.radius * (0.95 + rand() * 0.05)
        : Math.cbrt(inner ** 3 / o.radius ** 3 + rand() * (1 - inner ** 3 / o.radius ** 3)) *
          o.radius;
    positions.set([r * s * Math.cos(lon), r * u, r * s * Math.sin(lon)], i * 3);
    const c = pick(o.palette, Math.floor(rand() * o.palette.length));
    colors.set([c.r, c.g, c.b], i * 3);
    scales[i] = 0.5 + rand() * 0.7;
  }
  const material = createParticleMaterial({
    size: o.size ?? 0.3,
    opacity: o.opacity ?? 1,
    twinkle: o.twinkle ?? 0.25,
  });
  return new THREE.Points(makeGeometry(positions, colors, scales), material);
}

/** Generic particle cloud from a point generator. */
export function createCloud(
  count: number,
  seed: number,
  palette: readonly string[],
  point: (rand: () => number, i: number) => [number, number, number],
  material: ParticleMaterialOptions,
  scaleRange: [number, number] = [0.4, 1.1],
): THREE.Points {
  const rand = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions.set(point(rand, i), i * 3);
    const c = pick(palette, Math.floor(rand() * palette.length));
    colors.set([c.r, c.g, c.b], i * 3);
    scales[i] = scaleRange[0] + rand() * (scaleRange[1] - scaleRange[0]);
  }
  return new THREE.Points(
    makeGeometry(positions, colors, scales),
    createParticleMaterial(material),
  );
}

/** Gaussian random number (Box–Muller). */
export function gauss(rand: () => number): number {
  return Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());
}

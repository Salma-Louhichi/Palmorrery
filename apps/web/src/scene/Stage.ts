import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createCloud, createStarfield } from './particles';
import { damp, type Model, type ModelEntry, type Part } from './models/types';
import { ViewMemory } from './ViewMemory';

const MAX_TILT = 0.9;
const FADE_SPEED = 3;

interface PullState {
  /** 0 = in place, 1 = fully pulled out. */
  amount: number;
  target: 0 | 1;
  /** Where the part's centre should go when fully pulled out (world space). */
  world: THREE.Vector3;
  /** Scale when fully pulled out. */
  scale: number;
}

interface Pulled {
  id: string;
  x: number;
  y: number;
  depth: number;
}

export interface StageEvents {
  onSelect(part: Part | null): void;
  onModelChange(model: Model, index: number): void;
}

interface CameraTween {
  from: THREE.Vector3;
  to: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  t: number;
  /** Seconds. */
  duration: number;
}

export interface ScreenCircle {
  x: number;
  y: number;
  r: number;
}

/**
 * Owns the renderer, camera, labels and the models.
 * Gesture, mouse and keyboard input all go through this small API:
 * explode, rotate, zoom, select, pull out, switch model.
 */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private readonly scene = new THREE.Scene();
  private readonly pivot = new THREE.Group();
  private readonly starfield = createStarfield();
  private readonly raycaster = new THREE.Raycaster();
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();

  private index = 0;
  private fade = 1;
  private leaving: Array<{ model: Model; fade: number }> = [];

  private explode = 0;
  private explodeTarget = 0;
  private yaw = 0;
  private yawTarget = 0;
  private tilt = 0;
  private tiltTarget = 0;

  private selectedId: string | null = null;
  private readonly partScale = new Map<string, number>();
  private readonly pulls = new Map<string, PullState>();
  private pulled: Pulled | null = null;
  private readonly labels = new Map<string, HTMLButtonElement>();
  private labelsVisible = true;

  private camTween: CameraTween | null = null;
  /**
   * prefers-reduced-motion: no slow spins or twinkling, and camera moves and model changes
   * happen at once instead of gliding. Hand and mouse control still move things directly.
   */
  reducedMotion = false;
  /** A part to fly the camera to once this frame's positions are known. */
  private pendingFocus: { id: string; distance: number } | null = null;
  /** Classroom viewer: the host's camera, eased towards every frame. */
  private following: { camera: THREE.Vector3; target: THREE.Vector3 } | null = null;
  private readonly views = new ViewMemory(safeStorage());
  private lastViewSave = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly labelLayer: HTMLElement,
    readonly entries: readonly ModelEntry[],
    private readonly events: StageEvents,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setClearColor(0x000000, 0);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 3000);
    // Map-style navigation: drag pans, right-drag (or Ctrl/Shift + drag) rotates and tilts,
    // the wheel or a trackpad pinch zooms towards the cursor. One finger pans on touch screens,
    // two fingers zoom and rotate.
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = true;
    this.controls.zoomToCursor = true;
    this.controls.zoomSpeed = 1.2;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // Grabbing the view cancels any camera animation in progress.
    this.controls.addEventListener('start', () => (this.camTween = null));

    this.scene.add(this.starfield, this.pivot);
    this.resize();
    this.enterModel(0, true);
  }

  // ---- Models -------------------------------------------------------------

  /**
   * Models are built the first time they are shown (or during idle time, see prebuild): the
   * Milky Way alone is 112,000 particles, and nobody sees it in the first second.
   */
  private readonly built: Array<Model | undefined> = [];

  private modelAt(index: number): Model {
    let m = this.built[index];
    if (!m) {
      const entry = this.entries[index];
      if (!entry) throw new Error('No model');
      m = entry.build();
      const pr = this.pixelRatio;
      for (const mat of m.materials)
        if (mat.uniforms.uPixelRatio) mat.uniforms.uPixelRatio.value = pr;
      this.built[index] = m;
    }
    return m;
  }

  get model(): Model {
    return this.modelAt(this.index);
  }

  get modelCount(): number {
    return this.entries.length;
  }

  /** Builds the models not shown yet, one per idle moment, so switching later is instant. */
  prebuild(): void {
    const next = this.entries.findIndex((_, i) => !this.built[i]);
    if (next < 0) return;
    const later = (cb: () => void) =>
      'requestIdleCallback' in window
        ? requestIdleCallback(cb, { timeout: 2000 })
        : setTimeout(cb, 200);
    later(() => {
      this.modelAt(next);
      this.prebuild();
    });
  }

  get modelIndex(): number {
    return this.index;
  }

  setModel(index: number): void {
    const n = this.entries.length;
    const next = ((index % n) + n) % n;
    if (next === this.index) return;
    this.leaving.push({ model: this.model, fade: this.fade });
    this.enterModel(next, false);
  }

  nextModel(step = 1): void {
    this.setModel(this.index + step);
  }

  private enterModel(index: number, instant: boolean): void {
    this.index = index;
    const model = this.model;
    this.leaving = this.leaving.filter((l) => l.model !== model);
    this.pivot.add(model.root);
    this.fade = instant ? 1 : 0;
    this.applyFade(model, this.fade);

    this.pulls.clear();
    this.pulled = null;
    this.partScale.clear();
    this.selectedId = null;
    this.explode = this.explodeTarget = model.defaultExplode;
    this.yaw = this.yawTarget = 0;
    this.tilt = this.tiltTarget = 0;

    const { distance, elevation } = model.view;
    this.controls.minDistance = distance * 0.12;
    this.controls.maxDistance = distance * 3;
    // Go back to the view the user left this model in, if any; otherwise the default view.
    const saved = this.views.get(model.id);
    const to = saved
      ? new THREE.Vector3(...saved.position)
      : new THREE.Vector3(0, Math.sin(elevation) * distance, Math.cos(elevation) * distance);
    const toTarget = saved ? new THREE.Vector3(...saved.target) : new THREE.Vector3();
    if (instant) {
      this.controls.target.copy(toTarget);
      this.camera.position.copy(to);
    } else {
      this.tweenCamera(to, toTarget, 1.2);
    }

    this.buildLabels();
    this.events.onSelect(null);
    this.events.onModelChange(model, index);
  }

  private applyFade(model: Model, fade: number): void {
    for (const m of model.materials) {
      const u = m.uniforms.uFade;
      if (u) u.value = fade;
    }
    for (const f of model.faders) f.material.opacity = f.opacity * fade;
  }

  // ---- View ---------------------------------------------------------------

  get explodeAmount(): number {
    return this.explode;
  }

  setExplodeTarget(value: number): void {
    this.explodeTarget = THREE.MathUtils.clamp(value, 0, 1);
  }

  rotateBy(dYaw: number, dTilt: number): void {
    this.yawTarget += dYaw;
    this.tiltTarget = THREE.MathUtils.clamp(this.tiltTarget + dTilt, -MAX_TILT, MAX_TILT);
  }

  /** What another screen needs to show the same view (classroom host). */
  shareView(): {
    model: number;
    explode: number;
    yaw: number;
    tilt: number;
    camera: [number, number, number];
    target: [number, number, number];
    selected: string | null;
  } {
    const c = this.camera.position;
    const t = this.controls.target;
    const r = (v: number) => Math.round(v * 1000) / 1000;
    return {
      model: this.index,
      explode: r(this.explodeTarget),
      yaw: r(this.yawTarget),
      tilt: r(this.tiltTarget),
      camera: [r(c.x), r(c.y), r(c.z)],
      target: [r(t.x), r(t.y), r(t.z)],
      selected: this.selectedId,
    };
  }

  /**
   * Shows the host's view (classroom viewer). Explode, rotation and camera ease towards it
   * each frame, so a 15 Hz stream looks smooth at 60 fps.
   */
  followView(v: ReturnType<Stage['shareView']>): void {
    this.setModel(v.model);
    this.explodeTarget = THREE.MathUtils.clamp(v.explode, 0, 1);
    this.yawTarget = v.yaw;
    this.tiltTarget = THREE.MathUtils.clamp(v.tilt, -MAX_TILT, MAX_TILT);
    this.following ??= { camera: new THREE.Vector3(), target: new THREE.Vector3() };
    this.following.camera.fromArray(v.camera);
    this.following.target.fromArray(v.target);
    this.camTween = null;
    if (v.selected !== this.selectedId && (v.selected === null || this.part(v.selected))) {
      this.select(v.selected);
    }
  }

  stopFollowing(): void {
    this.following = null;
  }

  /** Extra particles for the `?stress=` benchmark, animated like the models'. */
  private readonly stressMaterials: THREE.ShaderMaterial[] = [];

  /**
   * Benchmark only: adds `count` particles in a thick, twinkling disc around the model, drawn
   * with the same shader as everything else, to measure how many the page can carry.
   */
  addStressCloud(count: number): void {
    const cloud = createCloud(
      count,
      9001,
      ['#9fb4ff', '#ffd9a0', '#ffffff', '#b7f3e8'],
      (rand) => {
        const r = 8 + Math.sqrt(rand()) * 90;
        const a = rand() * Math.PI * 2;
        return [r * Math.cos(a), (rand() - 0.5) * 12, r * Math.sin(a)];
      },
      { size: 0.25, twinkle: 0.4, opacity: 0.8 },
    );
    const material = cloud.material as THREE.ShaderMaterial;
    const pr = material.uniforms.uPixelRatio;
    if (pr) pr.value = this.pixelRatio;
    this.stressMaterials.push(material);
    this.pivot.add(cloud);
  }

  /** Particles in the scene right now (stars plus the model on screen). */
  get particleCount(): number {
    let n = 0;
    this.scene.traverse((o) => {
      if (o instanceof THREE.Points) n += o.geometry.getAttribute('position').count;
    });
    return n;
  }

  /** The GPU's name, where the browser reveals it. */
  get gpuName(): string {
    const gl = this.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  }

  get cameraDistance(): number {
    return this.camera.position.distanceTo(this.controls.target);
  }

  setCameraDistance(distance: number): void {
    this.camTween = null;
    const d = THREE.MathUtils.clamp(distance, this.controls.minDistance, this.controls.maxDistance);
    this.v1.copy(this.camera.position).sub(this.controls.target).setLength(d);
    this.camera.position.copy(this.controls.target).add(this.v1);
  }

  resetView(): void {
    const model = this.model;
    this.views.clear(model.id);
    this.yawTarget = 0;
    this.tiltTarget = 0;
    this.release();
    this.setExplodeTarget(model.defaultExplode);
    const { distance, elevation } = model.view;
    this.tweenCamera(
      new THREE.Vector3(0, Math.sin(elevation) * distance, Math.cos(elevation) * distance),
      new THREE.Vector3(),
      0.8,
    );
  }

  private tweenCamera(to: THREE.Vector3, toTarget: THREE.Vector3, duration: number): void {
    this.camTween = {
      from: this.camera.position.clone(),
      to,
      fromTarget: this.controls.target.clone(),
      toTarget,
      t: 0,
      duration,
    };
  }

  /** Zooms by a factor (< 1 = closer), keeping the point under (x, y) still, like a map. */
  zoomAt(x: number, y: number, factor: number): void {
    const ndc = new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const normal = this.camera.getWorldDirection(new THREE.Vector3());
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, this.controls.target);
    const hit = this.raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    const target = this.controls.target.clone();
    const offset = this.camera.position.clone().sub(target);
    const d = THREE.MathUtils.clamp(
      offset.length() * factor,
      this.controls.minDistance,
      this.controls.maxDistance,
    );
    const k = d / offset.length();
    const toTarget = hit ? target.clone().lerp(hit, 1 - k) : target;
    this.tweenCamera(toTarget.clone().add(offset.multiplyScalar(k)), toTarget, 0.35);
  }

  /** Zooms towards the centre of the screen. */
  zoomBy(factor: number): void {
    this.zoomAt(innerWidth / 2, innerHeight / 2, factor);
  }

  /**
   * Flies the camera to a part, `distance` away, keeping the viewing direction. Done on the
   * next update, after the model has placed its parts for the (possibly new) date.
   */
  focusOn(id: string, distance: number): void {
    this.pendingFocus = { id, distance };
  }

  /** Pans the view by a number of screen pixels. */
  panBy(dx: number, dy: number): void {
    const distance = this.cameraDistance;
    const perPixel =
      (2 * distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / innerHeight;
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    const move = right.multiplyScalar(-dx * perPixel).add(up.multiplyScalar(dy * perPixel));
    this.tweenCamera(
      this.camera.position.clone().add(move),
      this.controls.target.clone().add(move),
      0.25,
    );
  }

  toggleLabels(): boolean {
    this.labelsVisible = !this.labelsVisible;
    this.labelLayer.classList.toggle('labels-off', !this.labelsVisible);
    return this.labelsVisible;
  }

  // ---- Selection & pull-out ----------------------------------------------

  get selected(): string | null {
    return this.selectedId;
  }

  get pulledId(): string | null {
    return this.pulled?.id ?? null;
  }

  part(id: string | null): Part | null {
    return this.model.parts.find((p) => p.id === id) ?? null;
  }

  select(id: string | null): void {
    if (id === this.selectedId) return;
    this.selectedId = id;
    for (const [pid, label] of this.labels) label.classList.toggle('active', pid === id);
    this.events.onSelect(this.part(id));
  }

  /** Pulls a part out towards the camera at screen point (x, y). Call again to move it. */
  pullOut(id: string, x: number, y: number): void {
    const part = this.part(id);
    if (!part) return;
    if (this.pulled && this.pulled.id !== id) this.release();
    if (!this.pulled) this.pulled = { id, x, y, depth: this.cameraDistance * 0.55 };
    this.pulled.x = x;
    this.pulled.y = y;

    let rec = this.pulls.get(id);
    if (!rec) {
      rec = { amount: 0, target: 1, world: new THREE.Vector3(), scale: 1 };
      this.pulls.set(id, rec);
    }
    rec.target = 1;
    const depth = this.pulled.depth;
    const desired = depth * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 0.22;
    part.object.parent?.getWorldScale(this.v2);
    rec.scale = THREE.MathUtils.clamp(desired / (part.radius * this.v2.x), 1, 6);
    this.select(id);
  }

  /** Sends the pulled-out part back to its place. */
  release(): void {
    if (!this.pulled) return;
    const rec = this.pulls.get(this.pulled.id);
    if (rec) rec.target = 0;
    this.pulled = null;
  }

  /** Click behaviour: pull a part out, or put it back if it is already out. */
  togglePull(id: string, x: number, y: number): void {
    if (this.pulled?.id === id) this.release();
    else this.pullOut(id, x, y);
  }

  /** Where a part is on screen: centre and radius in CSS pixels, or null if behind the camera. */
  screenCircle(part: Part): ScreenCircle | null {
    const world = part.object.localToWorld(this.v1.copy(part.center));
    part.object.getWorldScale(this.v2);
    const worldRadius = part.radius * this.v2.x;
    const right = this.v2
      .setFromMatrixColumn(this.camera.matrixWorld, 0)
      .multiplyScalar(worldRadius);
    const edge = right.add(world);
    const p = world.project(this.camera);
    if (p.z > 1) return null;
    const x = (p.x * 0.5 + 0.5) * innerWidth;
    const y = (-p.y * 0.5 + 0.5) * innerHeight;
    const e = edge.project(this.camera);
    const ex = (e.x * 0.5 + 0.5) * innerWidth;
    const ey = (-e.y * 0.5 + 0.5) * innerHeight;
    return { x, y, r: Math.max(6, Math.hypot(ex - x, ey - y)) };
  }

  /**
   * The part under a screen point. When several overlap (nested layers, a planet in front of
   * the Sun) the smallest one wins, which is the one the user is most likely aiming at.
   */
  partAt(x: number, y: number, slackPx = 14): string | null {
    let best: { id: string; r: number } | null = null;
    let nearest: { id: string; d: number } | null = null;
    for (const part of this.model.parts) {
      const c = this.screenCircle(part);
      if (!c) continue;
      const d = Math.hypot(c.x - x, c.y - y);
      if (d <= c.r + slackPx && (!best || c.r < best.r)) best = { id: part.id, r: c.r };
      const edge = d - c.r;
      if (!nearest || edge < nearest.d) nearest = { id: part.id, d: edge };
    }
    if (best) return best.id;
    return nearest && nearest.d < 40 ? nearest.id : null;
  }

  // ---- Frame --------------------------------------------------------------

  /** Share of full resolution to draw at (see perf/Quality): lower on slow devices. */
  private quality = 1;

  private get pixelRatio(): number {
    return Math.min(window.devicePixelRatio, 2) * this.quality;
  }

  setQuality(scale: number): void {
    this.quality = scale;
    this.resize();
  }

  resize(): void {
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    const pr = this.pixelRatio;
    const all = [
      ...this.built.flatMap((m) => m?.materials ?? []),
      this.starfield.material as THREE.ShaderMaterial,
    ];
    for (const m of all) {
      const u = m.uniforms.uPixelRatio;
      if (u) u.value = pr;
    }
  }

  update(dt: number, time: number, simDays: number): void {
    const model = this.model;

    this.explode = damp(this.explode, this.explodeTarget, 6, dt);
    this.yaw = damp(this.yaw, this.yawTarget, 8, dt);
    this.tilt = damp(this.tilt, this.tiltTarget, 8, dt);
    this.pivot.rotation.set(this.tilt, this.yaw, 0);

    const spin = this.reducedMotion ? 0 : dt;
    model.update({ dt, spin, time, explode: this.explode, simDays });

    if (this.camTween) {
      const tw = this.camTween;
      tw.t = this.reducedMotion ? 1 : Math.min(1, tw.t + dt / tw.duration);
      const k = tw.t < 0.5 ? 2 * tw.t * tw.t : 1 - (-2 * tw.t + 2) ** 2 / 2;
      this.camera.position.lerpVectors(tw.from, tw.to, k);
      this.controls.target.lerpVectors(tw.fromTarget, tw.toTarget, k);
      if (tw.t >= 1) this.camTween = null;
    }
    if (this.following) {
      const k = this.reducedMotion ? 1 : 1 - Math.exp(-10 * dt);
      this.camera.position.lerp(this.following.camera, k);
      this.controls.target.lerp(this.following.target, k);
    }
    this.controls.update();
    this.camera.updateMatrixWorld();
    this.pivot.updateMatrixWorld(true);
    if (this.pendingFocus) {
      const { id, distance } = this.pendingFocus;
      this.pendingFocus = null;
      const part = this.part(id);
      if (part) {
        const at = part.object.localToWorld(part.center.clone());
        const offset = this.camera.position.clone().sub(this.controls.target).setLength(distance);
        this.tweenCamera(at.clone().add(offset), at, 1.1);
      }
    }
    this.rememberView(time);

    this.applyPulls(model, dt);

    // Fades between models.
    const fadeStep = this.reducedMotion ? 1 : dt * FADE_SPEED;
    this.fade = Math.min(1, this.fade + fadeStep);
    this.applyFade(model, this.fade);
    this.leaving = this.leaving.filter((l) => {
      l.fade -= fadeStep;
      this.applyFade(l.model, Math.max(0, l.fade));
      if (l.fade > 0) return true;
      this.pivot.remove(l.model.root);
      return false;
    });

    // Twinkling stars hold still for reduced motion.
    const shaderTime = this.reducedMotion ? 0 : time;
    const starTime = (this.starfield.material as THREE.ShaderMaterial).uniforms.uTime;
    if (starTime) starTime.value = shaderTime;
    for (const mat of this.stressMaterials) {
      const u = mat.uniforms.uTime;
      if (u) u.value = shaderTime;
    }
    for (const m of [model, ...this.leaving.map((l) => l.model)]) {
      for (const mat of m.materials) {
        const u = mat.uniforms.uTime;
        if (u) u.value = shaderTime;
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.updateLabels();
  }

  /** Saves the current zoom, pan and angle for this model, a few times a second at most. */
  private rememberView(time: number): void {
    if (this.camTween || time - this.lastViewSave < 0.25) return;
    this.lastViewSave = time;
    const p = this.camera.position;
    const t = this.controls.target;
    this.views.set(this.model.id, { position: [p.x, p.y, p.z], target: [t.x, t.y, t.z] });
  }

  private applyPulls(model: Model, dt: number): void {
    const ndc = new THREE.Vector2();
    for (const part of model.parts) {
      const boost = part.id === this.selectedId ? 1.2 : 1;
      const base = damp(this.partScale.get(part.id) ?? 1, boost, 8, dt);
      this.partScale.set(part.id, base);

      const rec = this.pulls.get(part.id);
      if (!rec) {
        part.object.scale.setScalar(base);
        continue;
      }
      rec.amount = damp(rec.amount, rec.target, 7, dt);
      if (rec.target === 0 && rec.amount < 0.002) {
        this.pulls.delete(part.id);
        part.object.scale.setScalar(base);
        continue;
      }
      if (this.pulled?.id === part.id) {
        ndc.set((this.pulled.x / innerWidth) * 2 - 1, -(this.pulled.y / innerHeight) * 2 + 1);
        this.raycaster.setFromCamera(ndc, this.camera);
        this.raycaster.ray.at(this.pulled.depth, rec.world);
      }
      const parent = part.object.parent;
      if (!parent) continue;
      const target = parent.worldToLocal(this.v1.copy(rec.world));
      target.addScaledVector(part.center, -rec.scale);
      part.object.position.lerp(target, rec.amount);
      part.object.scale.setScalar(THREE.MathUtils.lerp(base, rec.scale, rec.amount));
    }
  }

  // ---- Labels -------------------------------------------------------------

  private buildLabels(): void {
    this.labelLayer.replaceChildren();
    this.labels.clear();
    this.labelSize.clear();
    for (const part of this.model.parts) {
      const label = document.createElement('button');
      label.type = 'button';
      label.className = 'label';
      label.textContent = part.name;
      label.addEventListener('click', () => {
        const c = this.screenCircle(part);
        this.togglePull(part.id, c?.x ?? innerWidth / 2, c?.y ?? innerHeight / 2);
      });
      this.labelLayer.append(label);
      this.labels.set(part.id, label);
    }
  }

  /** Label sizes, measured once (reading them every frame would force a layout). */
  private readonly labelSize = new Map<HTMLElement, { w: number; h: number }>();

  private sizeOf(label: HTMLElement): { w: number; h: number } {
    let size = this.labelSize.get(label);
    if (!size || size.w === 0) {
      size = { w: label.offsetWidth, h: label.offsetHeight };
      this.labelSize.set(label, size);
    }
    return size;
  }

  private updateLabels(): void {
    const circles = new Map(this.model.parts.map((p) => [p.id, this.screenCircle(p)]));
    // Place labels biggest part first (the selected one before all), and skip any label that
    // would land on one already placed: on a small screen the inner planets' labels would
    // otherwise pile up. A skipped label comes back when it's selected or there's room.
    const order = [...this.model.parts].sort((p, q) => {
      if (p.id === this.selectedId) return -1;
      if (q.id === this.selectedId) return 1;
      return (circles.get(q.id)?.r ?? 0) - (circles.get(p.id)?.r ?? 0);
    });
    const placed: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
    for (const part of order) {
      const label = this.labels.get(part.id);
      if (!label) continue;
      const c = circles.get(part.id);
      // A part drawn entirely inside another one (a core inside its shells) keeps its label
      // hidden until it is selected or the model is exploded, so labels don't pile up.
      const nested =
        c &&
        part.id !== this.selectedId &&
        [...circles].some(
          ([id, o]) =>
            id !== part.id && o && o.r > c.r && Math.hypot(o.x - c.x, o.y - c.y) + c.r < o.r,
        );
      if (!c || nested) {
        label.style.visibility = 'hidden';
        continue;
      }
      const a = THREE.MathUtils.degToRad(part.labelAngle ?? 0);
      const dx = Math.cos(a);
      const dy = -Math.sin(a);
      const x = c.x + dx * (c.r + 8);
      const y = c.y + dy * (c.r + 8);
      const shift = dx < -0.3 ? -1 : dx > 0.3 ? 0 : -0.5;
      const { w, h } = this.sizeOf(label);
      const box = {
        x0: x + shift * w - 2,
        y0: y - h / 2 - 2,
        x1: x + (shift + 1) * w + 2,
        y1: y + h / 2 + 2,
      };
      const overlaps = placed.some(
        (o) => box.x0 < o.x1 && box.x1 > o.x0 && box.y0 < o.y1 && box.y1 > o.y0,
      );
      if (overlaps && part.id !== this.selectedId) {
        label.style.visibility = 'hidden';
        continue;
      }
      placed.push(box);
      label.style.visibility = 'visible';
      label.style.opacity = String(this.fade);
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(${shift * 100}%, -50%)`;
    }
  }
}

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

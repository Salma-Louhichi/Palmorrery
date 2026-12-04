import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BODIES, meanLongitude, type Body } from './bodies';
import {
  createBodyParticles,
  createGlow,
  createOrbitRing,
  createRingParticles,
  createStarfield,
} from './particles';

interface BodyNode {
  body: Body;
  index: number;
  /** Moves along the orbit. */
  anchor: THREE.Group;
  /** Spins the body itself. */
  spinner: THREE.Group;
  orbitRing: THREE.Points | null;
  hit: THREE.Mesh;
  label: HTMLButtonElement;
  scale: number;
}

const MIN_DISTANCE = 25;
const MAX_DISTANCE = 320;
const MAX_TILT = 0.7;

const damp = (current: number, target: number, lambda: number, dt: number) =>
  THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));

/**
 * Owns the Three.js renderer, the solar-system scene graph and the HTML labels.
 * Exposes a small imperative API (explode, rotate, zoom, select) that both the
 * gesture controller and the mouse/keyboard UI drive.
 */
export class SolarScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private readonly scene = new THREE.Scene();
  private readonly system = new THREE.Group();
  private readonly nodes: BodyNode[] = [];
  private readonly materials: THREE.ShaderMaterial[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly tmp = new THREE.Vector3();

  private explode = 0.85;
  private explodeTarget = 0.85;
  private yaw = 0;
  private yawTarget = 0;
  private tilt = 0;
  private tiltTarget = 0;
  private selectedId: string | null = null;
  private labelsVisible = true;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly labelLayer: HTMLElement,
    private readonly onSelect: (id: string | null) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x060a18, 1);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
    this.camera.position.set(0, 70, 120);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = MIN_DISTANCE;
    this.controls.maxDistance = MAX_DISTANCE;

    const starfield = createStarfield();
    this.track(starfield);
    this.scene.add(starfield, this.system);

    BODIES.forEach((body, index) => this.addBody(body, index));
    this.resize();
  }

  private track(obj: THREE.Points): void {
    if (obj.material instanceof THREE.ShaderMaterial) this.materials.push(obj.material);
  }

  private addBody(body: Body, index: number): void {
    const anchor = new THREE.Group();
    const spinner = new THREE.Group();
    anchor.add(spinner);

    const particles = createBodyParticles(body, 1000 + index * 97);
    this.track(particles);
    spinner.add(particles);

    const ring = createRingParticles(body, 2000 + index);
    if (ring && body.ring) {
      this.track(ring);
      ring.rotation.x = body.ring.tilt;
      anchor.add(ring);
    }

    if (body.surface === 'sun') anchor.add(createGlow('#ffb347', body.radius * 7));

    let orbitRing: THREE.Points | null = null;
    if (body.orbit > 0) {
      orbitRing = createOrbitRing();
      this.track(orbitRing);
      this.system.add(orbitRing);
    }

    // Invisible, slightly larger sphere used for mouse picking.
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(body.radius * 1.4, 2.2), 12, 12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    hit.userData.id = body.id;
    anchor.add(hit);

    const label = document.createElement('button');
    label.className = 'label';
    label.type = 'button';
    label.textContent = body.name;
    label.addEventListener('click', () => this.select(body.id));
    this.labelLayer.append(label);

    this.system.add(anchor);
    this.nodes.push({ body, index, anchor, spinner, orbitRing, hit, label, scale: 1 });
  }

  // ---- Public API ---------------------------------------------------------

  get explodeAmount(): number {
    return this.explode;
  }

  setExplodeTarget(value: number): void {
    this.explodeTarget = THREE.MathUtils.clamp(value, 0, 1);
  }

  get explodeTargetValue(): number {
    return this.explodeTarget;
  }

  /** Rotate the whole system (radians). */
  rotateBy(dYaw: number, dTilt: number): void {
    this.yawTarget += dYaw;
    this.tiltTarget = THREE.MathUtils.clamp(this.tiltTarget + dTilt, -MAX_TILT, MAX_TILT);
  }

  get cameraDistance(): number {
    return this.camera.position.distanceTo(this.controls.target);
  }

  setCameraDistance(distance: number): void {
    const d = THREE.MathUtils.clamp(distance, MIN_DISTANCE, MAX_DISTANCE);
    this.tmp.copy(this.camera.position).sub(this.controls.target).setLength(d);
    this.camera.position.copy(this.controls.target).add(this.tmp);
  }

  resetView(): void {
    this.yawTarget = 0;
    this.tiltTarget = 0;
    this.camera.position.set(0, 70, 120);
    this.controls.target.set(0, 0, 0);
    this.setExplodeTarget(0.85);
  }

  select(id: string | null): void {
    if (id === this.selectedId) return;
    this.selectedId = id;
    for (const n of this.nodes) n.label.classList.toggle('active', n.body.id === id);
    this.onSelect(id);
  }

  get selected(): string | null {
    return this.selectedId;
  }

  selectRelative(step: number): void {
    const i = this.nodes.findIndex((n) => n.body.id === this.selectedId);
    const next = (i + step + this.nodes.length) % this.nodes.length;
    this.select(this.nodes[i < 0 && step < 0 ? this.nodes.length - 1 : next]?.body.id ?? null);
  }

  toggleLabels(): boolean {
    this.labelsVisible = !this.labelsVisible;
    this.labelLayer.classList.toggle('labels-off', !this.labelsVisible);
    return this.labelsVisible;
  }

  /** Body under a screen point (mouse picking), or null. */
  pick(clientX: number, clientY: number): string | null {
    const ndc = new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.nodes.map((n) => n.hit),
      false,
    );
    const id = hits[0]?.object.userData.id;
    return typeof id === 'string' ? id : null;
  }

  /** Body whose screen position is closest to (x, y), within maxPx. Used for pointing. */
  nearestOnScreen(x: number, y: number, maxPx: number): string | null {
    let best: string | null = null;
    let bestD = maxPx;
    for (const n of this.nodes) {
      const p = this.toScreen(n.anchor);
      if (!p) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = n.body.id;
      }
    }
    return best;
  }

  resize(): void {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const pr = Math.min(window.devicePixelRatio, 2);
    for (const m of this.materials) {
      const u = m.uniforms.uPixelRatio;
      if (u) u.value = pr;
    }
  }

  /**
   * @param dt seconds since last frame
   * @param simDays simulation time, days since J2000
   * @param time wall-clock seconds (for shader animation)
   */
  update(dt: number, simDays: number, time: number): void {
    this.explode = damp(this.explode, this.explodeTarget, 6, dt);
    this.yaw = damp(this.yaw, this.yawTarget, 8, dt);
    this.tilt = damp(this.tilt, this.tiltTarget, 8, dt);
    this.system.rotation.set(this.tilt, this.yaw, 0);

    const sunRadius = BODIES[0]?.radius ?? 6;
    for (const n of this.nodes) {
      const { body } = n;
      if (body.orbit > 0) {
        const assembled = sunRadius * 0.9 + body.orbit * 0.28;
        const r = THREE.MathUtils.lerp(assembled, body.orbit, this.explode);
        const a = meanLongitude(body, simDays);
        // Ecliptic seen from the north: counter-clockwise from above.
        n.anchor.position.set(r * Math.cos(a), 0, -r * Math.sin(a));
        if (n.orbitRing) {
          n.orbitRing.scale.setScalar(r);
          const u = (n.orbitRing.material as THREE.ShaderMaterial).uniforms.uOpacity;
          if (u) u.value = 0.12 + 0.3 * this.explode;
        }
      }
      n.spinner.rotation.y += dt * (body.surface === 'sun' ? 0.05 : 0.35);
      const targetScale = body.id === this.selectedId ? 1.3 : 1;
      n.scale = damp(n.scale, targetScale, 8, dt);
      n.anchor.scale.setScalar(n.scale);
    }

    for (const m of this.materials) {
      const u = m.uniforms.uTime;
      if (u) u.value = time;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.updateLabels();
  }

  private toScreen(obj: THREE.Object3D, yOffset = 0): { x: number; y: number } | null {
    obj.getWorldPosition(this.tmp);
    this.tmp.y += yOffset;
    this.tmp.project(this.camera);
    if (this.tmp.z > 1) return null;
    return { x: (this.tmp.x * 0.5 + 0.5) * innerWidth, y: (-this.tmp.y * 0.5 + 0.5) * innerHeight };
  }

  private updateLabels(): void {
    for (const n of this.nodes) {
      const p = this.toScreen(n.anchor);
      if (!p) {
        n.label.style.visibility = 'hidden';
        continue;
      }
      n.label.style.visibility = 'visible';
      const offset = 10 + n.body.radius * 3;
      n.label.style.transform = `translate(${Math.round(p.x + offset)}px, ${Math.round(p.y - 12)}px)`;
    }
  }
}

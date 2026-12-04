import * as THREE from 'three';
import { BODIES, MOON, meanLongitude, type Body } from '../bodies';
import {
  createBodyParticles,
  createCloud,
  createGlow,
  createOrbitLine,
  createOrbitRing,
  createRingParticles,
} from '../particles';
import { collectMaterials, type Model, type Part } from './types';

const numberFormat = new Intl.NumberFormat('en-US');

/** Asteroid belt between Mars and Jupiter, as a fraction of its fully spread radius. */
const BELT_ORBIT = 34.5;

function partFor(body: Body, object: THREE.Object3D): Part {
  return {
    id: body.id,
    name: body.name,
    object,
    center: new THREE.Vector3(),
    radius: Math.max(body.radius, 1.2),
    info: {
      summary: body.facts.summary,
      stats: [
        ['Diameter', `${numberFormat.format(body.facts.diameterKm)} km`],
        ['Distance', body.facts.distance],
        ['Year', body.facts.year],
        ['Day', body.facts.day],
      ],
    },
  };
}

export function createSolarSystem(): Model {
  const root = new THREE.Group();
  const parts: Part[] = [];
  const orbits: Array<{ path: THREE.Object3D; orbit: number }> = [];
  const spinners: Array<{ obj: THREE.Object3D; speed: number }> = [];

  BODIES.forEach((body, index) => {
    const object = new THREE.Group();
    const spinner = createBodyParticles(body, 1000 + index * 97);
    object.add(spinner);
    spinners.push({ obj: spinner, speed: body.surface === 'sun' ? 0.05 : 0.35 });

    const ring = createRingParticles(body, 2000 + index);
    if (ring && body.ring) {
      ring.rotation.x = body.ring.tilt;
      object.add(ring);
    }
    if (body.surface === 'sun') object.add(createGlow('#ffb347', body.radius * 6));

    if (body.orbit > 0) {
      // The white path the planet travels on: dotted ring over a faint continuous line.
      const path = new THREE.Group();
      path.add(createOrbitLine(), createOrbitRing());
      root.add(path);
      orbits.push({ path, orbit: body.orbit });
    }
    root.add(object);
    const part = partFor(body, object);
    // Earth's label goes left so it never sits on top of the Moon's.
    if (body.id === 'earth') part.labelAngle = 160;
    parts.push(part);
  });

  // The Moon, circling Earth.
  const moonObject = new THREE.Group();
  const moonSpinner = createBodyParticles(MOON, 4242);
  moonObject.add(moonSpinner);
  spinners.push({ obj: moonSpinner, speed: 0.2 });
  root.add(moonObject);
  const moonPart = partFor(MOON, moonObject);
  moonPart.radius = 0.8;
  moonPart.labelAngle = -40;
  parts.push(moonPart);

  // Asteroid belt: a thin, lumpy ring of rocky dust.
  const belt = createCloud(
    3200,
    77,
    ['#a59f94', '#c9c1b2', '#8a8378', '#e2d9c8'],
    (rand) => {
      const r = 1 + (rand() - 0.5) * 0.16 + (rand() - 0.5) * 0.06;
      const a = rand() * Math.PI * 2;
      return [r * Math.cos(a), (rand() - 0.5) * 0.03, r * Math.sin(a)];
    },
    { size: 0.12, opacity: 0.75, twinkle: 0.3, minSize: 1.2 },
    [0.5, 1.2],
  );
  root.add(belt);

  const sunRadius = BODIES[0]?.radius ?? 6;
  // Fist: everything huddles around the Sun. Open hand: the full, spread-out system.
  const radiusFor = (orbit: number, explode: number) =>
    THREE.MathUtils.lerp(sunRadius * 1.05 + orbit * 0.19, orbit, explode);

  const earthIndex = BODIES.findIndex((b) => b.id === 'earth');

  return {
    id: 'solar-system',
    title: 'Solar System',
    subtitle: 'Sizes and distances not to scale. Planet positions follow the date below.',
    root,
    parts,
    ...collectMaterials(root),
    defaultExplode: 0.85,
    tourExplode: 0.85,
    view: { distance: 140, elevation: 0.5 },
    usesTime: true,
    update({ dt, explode, simDays }) {
      BODIES.forEach((body, i) => {
        const part = parts[i];
        if (!part) return;
        if (body.orbit === 0) {
          part.object.position.set(0, 0, 0);
          return;
        }
        const r = radiusFor(body.orbit, explode);
        const a = meanLongitude(body, simDays);
        part.object.position.set(r * Math.cos(a), 0, -r * Math.sin(a));
      });

      const earth = parts[earthIndex]?.object.position;
      if (earth) {
        const r = THREE.MathUtils.lerp(2.1, MOON.orbit, explode);
        const a = meanLongitude(MOON, simDays);
        moonObject.position.set(earth.x + r * Math.cos(a), 0, earth.z - r * Math.sin(a));
      }

      for (const { path, orbit } of orbits) path.scale.setScalar(radiusFor(orbit, explode));
      belt.scale.setScalar(radiusFor(BELT_ORBIT, explode));
      belt.rotation.y += dt * 0.02;
      for (const s of spinners) s.obj.rotation.y += dt * s.speed;
    },
  };
}

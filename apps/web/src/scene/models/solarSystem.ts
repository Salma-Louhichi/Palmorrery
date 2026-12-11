import {
  DAYS_PER_CENTURY,
  heliocentricAt,
  moonAt,
  moonDirection,
  orbitPath,
  PLANET_ELEMENTS,
  type PlanetId,
  type Vec3,
} from '@palmorrery/orbital';
import * as THREE from 'three';
import { languageTag, t } from '../../i18n';
import { BODIES, MOON, type Body } from '../bodies';
import {
  createBodyParticles,
  createCloud,
  createGlow,
  createOrbitLine,
  createOrbitRing,
  createRingParticles,
} from '../particles';
import { collectMaterials, type Model, type Part } from './types';

/** Asteroid belt between Mars and Jupiter, as a fraction of its fully spread radius. */
const BELT_ORBIT = 34.5;

/** The JPL elements for a body, if it is a planet. */
const elementsFor = (body: Body) =>
  body.id in PLANET_ELEMENTS
    ? { id: body.id as PlanetId, ...PLANET_ELEMENTS[body.id as PlanetId] }
    : null;

/**
 * Heliocentric ecliptic position (AU, z towards ecliptic north) to scene axes (y up), in units
 * of the orbit's semi-major axis, so scaling by the scene orbit radius keeps the true shape.
 */
const toScene = (v: Vec3, a: number, out = new THREE.Vector3()) =>
  out.set(v.x / a, v.z / a, -v.y / a);

function partFor(body: Body, object: THREE.Object3D): Part {
  const km = new Intl.NumberFormat(languageTag()).format(body.facts.diameterKm);
  return {
    id: body.id,
    name: t(body.name),
    object,
    center: new THREE.Vector3(),
    radius: Math.max(body.radius, 1.2),
    info: {
      summary: t(body.facts.summary),
      stats: [
        [t('Diameter'), t('{n} km', { n: km })],
        [t('Distance'), t(body.facts.distance)],
        [t('Year'), t(body.facts.year)],
        [t('Day'), t(body.facts.day)],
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

    const elements = elementsFor(body);
    if (body.orbit > 0 && elements) {
      // The white path the planet travels on: its real ellipse, tilted by its real
      // inclination, as a dotted ring over a faint continuous line.
      const shape = (n: number) =>
        orbitPath(elements.id, 0, n).map((v) => toScene(v, elements.at.a));
      const path = new THREE.Group();
      path.add(createOrbitLine(shape(256)), createOrbitRing(shape(540)));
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
    title: t('Solar System'),
    subtitle: t(
      'Real planet positions for the date below, from NASA JPL orbital data. Sizes and distances not to scale.',
    ),
    root,
    parts,
    ...collectMaterials(root),
    defaultExplode: 0.85,
    tourExplode: 0.85,
    view: { distance: 140, elevation: 0.5 },
    usesTime: true,
    update({ spin, explode, simDays }) {
      BODIES.forEach((body, i) => {
        const part = parts[i];
        if (!part) return;
        if (body.orbit === 0) {
          part.object.position.set(0, 0, 0);
          return;
        }
        const elements = elementsFor(body);
        if (!elements) return;
        // Real position for the date from JPL's elements, at this model's (compressed) scale.
        const v = heliocentricAt(elements.id, simDays / DAYS_PER_CENTURY);
        toScene(v, elements.at.a, part.object.position).multiplyScalar(
          radiusFor(body.orbit, explode),
        );
      });

      const earth = parts[earthIndex]?.object.position;
      if (earth) {
        // Real direction from Earth (so eclipses line up), at a compressed distance.
        const r = THREE.MathUtils.lerp(2.1, MOON.orbit, explode);
        const d = moonDirection(moonAt(simDays / DAYS_PER_CENTURY));
        toScene(d, 1 / r, moonObject.position).add(earth);
      }

      for (const { path, orbit } of orbits) path.scale.setScalar(radiusFor(orbit, explode));
      belt.scale.setScalar(radiusFor(BELT_ORBIT, explode));
      belt.rotation.y += spin * 0.02;
      for (const s of spinners) s.obj.rotation.y += spin * s.speed;
    },
  };
}

import * as THREE from 'three';
import { BODIES, meanLongitude } from '../bodies';
import {
  createBodyParticles,
  createGlow,
  createOrbitRing,
  createRingParticles,
} from '../particles';
import { collectMaterials, type Model, type Part } from './types';

const numberFormat = new Intl.NumberFormat('en-US');

export function createSolarSystem(): Model {
  const root = new THREE.Group();
  const parts: Part[] = [];
  const rings: Array<{ ring: THREE.Points; orbit: number }> = [];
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
    if (body.surface === 'sun') object.add(createGlow('#ffb347', body.radius * 7));

    if (body.orbit > 0) {
      const orbitRing = createOrbitRing();
      root.add(orbitRing);
      rings.push({ ring: orbitRing, orbit: body.orbit });
    }
    root.add(object);

    parts.push({
      id: body.id,
      name: body.name,
      object,
      center: new THREE.Vector3(),
      radius: Math.max(body.radius, 1.2),
      info: {
        summary: body.facts.summary,
        stats: [
          ['Diameter', `${numberFormat.format(body.facts.diameterKm)} km`],
          ['From the Sun', body.facts.distance],
          ['Year', body.facts.year],
          ['Day', body.facts.day],
        ],
      },
    });
  });

  const sunRadius = BODIES[0]?.radius ?? 6;
  const radiusFor = (orbit: number, explode: number) =>
    THREE.MathUtils.lerp(sunRadius * 0.9 + orbit * 0.28, orbit, explode);

  return {
    id: 'solar-system',
    title: 'Solar System',
    subtitle: 'Sizes and distances not to scale. Planet positions follow the date below.',
    root,
    parts,
    ...collectMaterials(root),
    defaultExplode: 0.85,
    tourExplode: 0.85,
    view: { distance: 125, elevation: 0.5 },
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
      for (const { ring, orbit } of rings) {
        ring.scale.setScalar(radiusFor(orbit, explode));
        const u = (ring.material as THREE.ShaderMaterial).uniforms.uOpacity;
        if (u) u.value = 0.12 + 0.3 * explode;
      }
      for (const s of spinners) s.obj.rotation.y += dt * s.speed;
    },
  };
}

import * as THREE from 'three';
import { createCloud, gauss } from '../particles';
import { collectMaterials, type Model, type Part, type PartInfo } from './types';

/** Logarithmic spiral: r = R0 * e^(K * theta). Pitch angle about 12°, like the Milky Way's arms. */
const R0 = 7;
const K = Math.tan((12 * Math.PI) / 180);
const THETA_MAX = 3 * Math.PI;
const SUN_RADIUS = 31; // ≈ 26,000 light-years on this scale (disk radius ≈ 60)

const ARM_COLORS = ['#ffffff', '#dfe7ff', '#b9c9ff', '#9db4ff', '#ffb3d1'];
const BULGE_COLORS = ['#fff4dc', '#ffe1ad', '#ffd08a', '#ffffff'];

const spiral = (theta: number, phase: number, r = R0 * Math.exp(K * theta)) =>
  new THREE.Vector3(r * Math.cos(theta + phase), 0, r * Math.sin(theta + phase));

interface ArmSpec {
  id: string;
  name: string;
  phase: number;
  count: number;
  width: number;
  explode: readonly [number, number, number];
  info: PartInfo;
}

const ARMS: readonly ArmSpec[] = [
  {
    id: 'scutum-centaurus',
    name: 'Scutum–Centaurus Arm',
    phase: 0,
    count: 16000,
    width: 1.6,
    explode: [8, -5, 12],
    info: {
      summary:
        'One of the two major arms. It starts at the end of the central bar and is packed with young stars and star-forming clouds.',
      stats: [['Type', 'major arm']],
    },
  },
  {
    id: 'sagittarius',
    name: 'Sagittarius Arm',
    phase: Math.PI / 2,
    count: 8000,
    width: 1.2,
    explode: [12, 4, -6],
    info: {
      summary:
        'A minor arm between the Sun and the centre. It holds bright nebulae such as the Lagoon and the Eagle.',
      stats: [['Type', 'minor arm']],
    },
  },
  {
    id: 'perseus',
    name: 'Perseus Arm',
    phase: Math.PI,
    count: 16000,
    width: 1.6,
    explode: [-6, 9, -14],
    info: {
      summary:
        'A major arm lying just beyond the Sun, rich in hot blue stars and glowing hydrogen clouds.',
      stats: [
        ['Type', 'major arm'],
        ['Distance from us', 'about 6,400 light-years'],
      ],
    },
  },
  {
    id: 'norma',
    name: 'Norma Arm',
    phase: (3 * Math.PI) / 2,
    count: 8000,
    width: 1.2,
    explode: [-12, -6, 6],
    info: {
      summary:
        'A minor arm that begins close to the central bar and winds out to the far edge of the disc.',
      stats: [['Type', 'minor arm']],
    },
  },
];

export function createGalaxy(): Model {
  const root = new THREE.Group();
  const spin = new THREE.Group();
  root.add(spin);
  const parts: Part[] = [];
  const explodeDirs: Array<readonly [number, number, number]> = [];

  const addPart = (
    part: Omit<Part, 'object'>,
    object: THREE.Object3D,
    explode: readonly [number, number, number],
  ) => {
    spin.add(object);
    parts.push({ ...part, object });
    explodeDirs.push(explode);
  };

  // Bulge, bar and faint disc.
  const bulge = new THREE.Group();
  bulge.add(
    createCloud(
      9000,
      11,
      BULGE_COLORS,
      (rand) => [gauss(rand) * 4.5, gauss(rand) * 2.6, gauss(rand) * 4.5],
      { size: 0.5, twinkle: 0.3 },
    ),
    createCloud(
      4000,
      12,
      BULGE_COLORS,
      (rand) => {
        const x = gauss(rand) * 8;
        const z = gauss(rand) * 2.2;
        const a = 0.47;
        return [
          x * Math.cos(a) - z * Math.sin(a),
          gauss(rand) * 1.2,
          x * Math.sin(a) + z * Math.cos(a),
        ];
      },
      { size: 0.45, twinkle: 0.3 },
    ),
    createCloud(
      9000,
      13,
      ['#7f8fc0', '#9aa6d6', '#c6b8d8'],
      (rand) => {
        const r = -Math.log(1 - rand() * 0.96) * 16;
        const a = rand() * Math.PI * 2;
        return [r * Math.cos(a), gauss(rand) * 0.8, r * Math.sin(a)];
      },
      { size: 0.35, opacity: 0.45, twinkle: 0.2 },
    ),
  );
  addPart(
    {
      id: 'bulge',
      name: 'Bulge and bar',
      center: new THREE.Vector3(0, 0, 0),
      radius: 7,
      labelAngle: -30,
      info: {
        summary:
          'A dense, bar-shaped crowd of old, reddish stars at the heart of the galaxy, surrounded by a thin disc of gas and stars.',
        stats: [['Bar length', 'about 27,000 light-years']],
      },
    },
    bulge,
    [0, 0, 0],
  );

  // Sagittarius A*: the central black hole, drawn as its glowing accretion disc.
  const sgr = new THREE.Group();
  const disc = createCloud(
    2200,
    14,
    ['#ffffff', '#ffd6a0', '#ff9a5a', '#ff6b3d'],
    (rand) => {
      const r = 1.1 + Math.pow(rand(), 1.6) * 1.8;
      const a = rand() * Math.PI * 2;
      return [r * Math.cos(a), gauss(rand) * 0.06, r * Math.sin(a)];
    },
    { size: 0.32, twinkle: 0.4 },
  );
  disc.rotation.x = 1.1;
  sgr.add(disc);
  addPart(
    {
      id: 'sgr-a',
      name: 'Sagittarius A*',
      center: new THREE.Vector3(),
      radius: 2.6,
      labelAngle: 0,
      info: {
        summary:
          'The supermassive black hole at the centre of the Milky Way. Its first image was released in 2022 by the Event Horizon Telescope.',
        stats: [
          ['Mass', 'about 4 million Suns'],
          ['Distance from us', 'about 26,000 light-years'],
        ],
      },
    },
    sgr,
    [-26, 4, 6],
  );

  // Spiral arms.
  ARMS.forEach((arm, i) => {
    const object = new THREE.Group();
    object.add(
      createCloud(
        arm.count,
        20 + i,
        ARM_COLORS,
        (rand) => {
          const theta = Math.pow(rand(), 0.85) * THETA_MAX;
          const p = spiral(theta, arm.phase);
          const spread = arm.width * (0.6 + theta / THETA_MAX);
          return [p.x + gauss(rand) * spread, gauss(rand) * 0.5, p.z + gauss(rand) * spread];
        },
        { size: 0.42, twinkle: 0.35 },
        [0.35, 1.0],
      ),
    );
    addPart(
      {
        id: arm.id,
        name: arm.name,
        center: spiral(THETA_MAX * 0.72, arm.phase),
        radius: 6,
        info: arm.info,
      },
      object,
      arm.explode,
    );
  });

  // Orion Spur, with the Sun.
  const sunAzimuth = Math.log(SUN_RADIUS / R0) / K + 0.75 * Math.PI;
  const sunPos = new THREE.Vector3(
    SUN_RADIUS * Math.cos(sunAzimuth),
    0,
    SUN_RADIUS * Math.sin(sunAzimuth),
  );
  const spur = new THREE.Group();
  spur.add(
    createCloud(
      2600,
      30,
      ARM_COLORS,
      (rand) => {
        const d = (rand() - 0.5) * 1.1;
        const r = SUN_RADIUS * Math.exp(K * d);
        const a = sunAzimuth + d;
        return [
          r * Math.cos(a) + gauss(rand) * 0.9,
          gauss(rand) * 0.4,
          r * Math.sin(a) + gauss(rand) * 0.9,
        ];
      },
      { size: 0.36, opacity: 0.8, twinkle: 0.3 },
    ),
    createCloud(
      1,
      31,
      ['#ffffff'],
      () => [sunPos.x, 0.3, sunPos.z],
      { size: 6, twinkle: 0 },
      [1, 1],
    ),
  );
  addPart(
    {
      id: 'sun',
      name: 'Our Sun',
      center: sunPos,
      radius: 2,
      labelAngle: 0,
      info: {
        summary:
          'The Sun lives in the Orion Spur, a short bridge of stars between the Sagittarius and Perseus arms. One trip around the galaxy takes it about 230 million years.',
        stats: [
          ['Distance from centre', 'about 26,000 light-years'],
          ['Orbital speed', 'about 230 km/s'],
        ],
      },
    },
    spur,
    [10, -3, 16],
  );

  // Globular clusters in the halo.
  const halo = new THREE.Group();
  const clusterSpots: THREE.Vector3[] = [];
  const spots = 14;
  for (let c = 0; c < spots; c++) {
    const a = (c / spots) * Math.PI * 2 + c * 1.7;
    const r = 30 + ((c * 37) % 30);
    clusterSpots.push(new THREE.Vector3(r * Math.cos(a), ((c * 13) % 24) - 12, r * Math.sin(a)));
  }
  halo.add(
    createCloud(
      spots * 140,
      40,
      ['#fff6e0', '#ffe8b8', '#ffffff'],
      (rand, i) => {
        const spot = clusterSpots[Math.floor(i / 140)] ?? new THREE.Vector3();
        return [spot.x + gauss(rand) * 0.7, spot.y + gauss(rand) * 0.7, spot.z + gauss(rand) * 0.7];
      },
      { size: 0.45, twinkle: 0.4 },
    ),
  );
  addPart(
    {
      id: 'globular-clusters',
      name: 'Globular clusters',
      center: clusterSpots[0] ?? new THREE.Vector3(),
      radius: 3,
      info: {
        summary:
          'Tight balls of up to a million ancient stars orbiting in the halo around the disc. Many are over 12 billion years old.',
        stats: [['Known around the Milky Way', 'about 150']],
      },
    },
    halo,
    [0, 14, 0],
  );

  return {
    id: 'milky-way',
    title: 'Milky Way',
    subtitle: 'Our home galaxy, about 100,000 light-years across. Not to scale.',
    root,
    parts,
    ...collectMaterials(root),
    defaultExplode: 0,
    tourExplode: 0.6,
    view: { distance: 110, elevation: 0.95 },
    usesTime: false,
    update({ dt, explode }) {
      spin.rotation.y -= dt * 0.03;
      parts.forEach((part, i) => {
        const [x, y, z] = explodeDirs[i] ?? [0, 0, 0];
        part.object.position.set(x * explode, y * explode, z * explode);
      });
    },
  };
}

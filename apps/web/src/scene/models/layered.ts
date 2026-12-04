import * as THREE from 'three';
import { createGlow, createShellParticles } from '../particles';
import { collectMaterials, type Model, type Part, type PartInfo } from './types';

export interface LayerSpec {
  id: string;
  name: string;
  radius: number;
  inner: number;
  palette: readonly string[];
  count: number;
  /** Where this layer goes at full exploded view (scene units). */
  explode: readonly [number, number, number];
  hemisphere?: 1 | -1;
  surface?: number;
  size?: number;
  opacity?: number;
  labelAngle?: number;
  info: PartInfo;
}

export interface LayeredSpec {
  id: string;
  title: string;
  subtitle: string;
  layers: readonly LayerSpec[];
  glow?: { color: string; size: number };
  view: Model['view'];
}

/** A body made of nested particle shells that separate in exploded view. */
export function createLayeredModel(spec: LayeredSpec): Model {
  const root = new THREE.Group();
  const parts: Part[] = [];
  const shells: THREE.Points[] = [];

  spec.layers.forEach((layer, i) => {
    const object = new THREE.Group();
    const shell = createShellParticles({
      radius: layer.radius,
      inner: layer.inner,
      count: layer.count,
      palette: layer.palette,
      seed: 500 + i * 31,
      ...(layer.hemisphere ? { hemisphere: layer.hemisphere } : {}),
      surface: layer.surface ?? 0.7,
      size: layer.size ?? 0.28,
      opacity: layer.opacity ?? 1,
    });
    shells.push(shell);
    object.add(shell);
    root.add(object);

    // Hemispheres are "centred" on their dome, so pointing and labels land on them.
    const center = new THREE.Vector3(0, (layer.hemisphere ?? 0) * layer.radius * 0.45, 0);
    parts.push({
      id: layer.id,
      name: layer.name,
      object,
      center,
      radius: layer.hemisphere ? layer.radius * 0.7 : layer.radius,
      info: layer.info,
      ...(layer.labelAngle !== undefined ? { labelAngle: layer.labelAngle } : {}),
    });
  });

  if (spec.glow) root.add(createGlow(spec.glow.color, spec.glow.size));

  return {
    id: spec.id,
    title: spec.title,
    subtitle: spec.subtitle,
    root,
    parts,
    ...collectMaterials(root),
    defaultExplode: 0,
    tourExplode: 0.75,
    view: spec.view,
    usesTime: false,
    update({ dt, explode }) {
      spec.layers.forEach((layer, i) => {
        const part = parts[i];
        if (!part) return;
        const [x, y, z] = layer.explode;
        part.object.position.set(x * explode, y * explode, z * explode);
        const shell = shells[i];
        if (shell) shell.rotation.y += dt * (0.06 + i * 0.015);
      });
    },
  };
}

export function createSunInterior(): Model {
  return createLayeredModel({
    id: 'sun',
    title: 'The Sun',
    subtitle: 'Inside our star. Open your hand to separate the layers.',
    glow: { color: '#ffb347', size: 34 },
    view: { distance: 48, elevation: 0.15 },
    layers: [
      {
        id: 'core',
        name: 'Core',
        radius: 2.4,
        inner: 0,
        count: 2600,
        palette: ['#fffbe8', '#fff1b8', '#ffe08a'],
        explode: [-2, -2, 2],
        surface: 0.5,
        labelAngle: -20,
        info: {
          summary:
            'Hydrogen fuses into helium here, turning about 4 million tonnes of matter into energy every second.',
          stats: [
            ['Extent', 'inner 25% of the radius'],
            ['Temperature', 'about 15 million °C'],
          ],
        },
      },
      {
        id: 'radiative',
        name: 'Radiative zone',
        radius: 5.2,
        inner: 2.4,
        count: 5200,
        palette: ['#ffe08a', '#ffc25a', '#fff0c0'],
        explode: [13, 3, 0],
        labelAngle: 0,
        info: {
          summary:
            'Energy moves outward as light, absorbed and re-emitted countless times. Crossing this zone can take more than 100,000 years.',
          stats: [
            ['Extent', '25% to 70% of the radius'],
            ['Temperature', '7 to 2 million °C'],
          ],
        },
      },
      {
        id: 'convection-top',
        name: 'Convection zone (north)',
        radius: 7.6,
        inner: 5.2,
        count: 4200,
        hemisphere: 1,
        palette: ['#ff9a4a', '#ff7a33', '#ffb86b'],
        explode: [0, 11, -2],
        labelAngle: 20,
        info: {
          summary:
            'Hot plasma rises, cools at the top and sinks again, like boiling soup. These currents carry energy to the surface.',
          stats: [
            ['Thickness', 'about 200,000 km'],
            ['Temperature', '2 million °C to 5,700 °C'],
          ],
        },
      },
      {
        id: 'convection-bottom',
        name: 'Convection zone (south)',
        radius: 7.6,
        inner: 5.2,
        count: 4200,
        hemisphere: -1,
        palette: ['#ff9a4a', '#ff7a33', '#ffb86b'],
        explode: [0, -11, -2],
        labelAngle: -20,
        info: {
          summary:
            'The tops of the rising cells show on the surface as granules, each about the size of a large country.',
          stats: [
            ['Granule size', 'about 1,000 km across'],
            ['Granule lifetime', 'about 10 minutes'],
          ],
        },
      },
      {
        id: 'photosphere',
        name: 'Photosphere',
        radius: 8.2,
        inner: 7.9,
        count: 3800,
        surface: 1,
        size: 0.24,
        opacity: 0.85,
        palette: ['#ffd37a', '#ffe9b0', '#ffb347'],
        explode: [8, -6, -8],
        labelAngle: -40,
        info: {
          summary:
            'The visible surface of the Sun. Sunspots are cooler, darker patches caused by strong magnetic fields.',
          stats: [
            ['Temperature', 'about 5,500 °C'],
            ['Thickness', 'about 500 km'],
          ],
        },
      },
      {
        id: 'corona',
        name: 'Corona',
        radius: 12,
        inner: 8.4,
        count: 4500,
        surface: 0.3,
        size: 0.22,
        opacity: 0.55,
        palette: ['#fff1e0', '#ffd8b0', '#ffffff'],
        explode: [-17, 0, -2],
        labelAngle: 180,
        info: {
          summary:
            'The outer atmosphere, strangely hotter than the surface below. You can see it with the naked eye only during a total solar eclipse.',
          stats: [
            ['Temperature', 'over 1 million °C'],
            ['Reach', 'millions of km into space'],
          ],
        },
      },
    ],
  });
}

export function createEarthInterior(): Model {
  return createLayeredModel({
    id: 'earth',
    title: 'Earth Interior',
    subtitle: 'The layers of our planet. Open your hand to separate them.',
    view: { distance: 44, elevation: 0.15 },
    layers: [
      {
        id: 'inner-core',
        name: 'Inner core',
        radius: 2.0,
        inner: 0,
        count: 2200,
        palette: ['#ffffff', '#fff4d6', '#ffe7a3'],
        explode: [-2, -2, 2],
        surface: 0.55,
        labelAngle: -20,
        info: {
          summary:
            'A solid ball of iron and nickel. It is about as hot as the surface of the Sun, but the crushing pressure keeps it solid.',
          stats: [
            ['Radius', 'about 1,220 km'],
            ['Temperature', 'about 5,200 °C'],
            ['State', 'solid'],
          ],
        },
      },
      {
        id: 'outer-core',
        name: 'Outer core',
        radius: 3.9,
        inner: 2.0,
        count: 4200,
        palette: ['#ffb347', '#ff9a3c', '#ffd27a'],
        explode: [12, 3, 0],
        labelAngle: 0,
        info: {
          summary:
            'Liquid iron and nickel. As it churns, it generates Earth’s magnetic field, which shields us from the solar wind.',
          stats: [
            ['Thickness', 'about 2,260 km'],
            ['Temperature', '4,000 to 5,500 °C'],
            ['State', 'liquid'],
          ],
        },
      },
      {
        id: 'mantle-top',
        name: 'Mantle (north)',
        radius: 7.6,
        inner: 3.9,
        count: 4800,
        hemisphere: 1,
        palette: ['#e8743b', '#d65a2e', '#f29a5c'],
        explode: [0, 11, -2],
        labelAngle: 20,
        info: {
          summary:
            'Hot rock that flows extremely slowly, a few centimetres a year. This slow churning moves the tectonic plates.',
          stats: [
            ['Thickness', 'about 2,900 km'],
            ['Share of volume', 'about 84%'],
          ],
        },
      },
      {
        id: 'mantle-bottom',
        name: 'Mantle (south)',
        radius: 7.6,
        inner: 3.9,
        count: 4800,
        hemisphere: -1,
        palette: ['#e8743b', '#d65a2e', '#f29a5c'],
        explode: [0, -11, -2],
        labelAngle: -20,
        info: {
          summary:
            'Rising plumes of hot mantle rock feed volcanic hotspots such as Hawaii and Iceland.',
          stats: [['Temperature', 'about 500 °C near the crust to 4,000 °C deep down']],
        },
      },
      {
        id: 'crust',
        name: 'Crust',
        radius: 8.4,
        inner: 7.8,
        count: 6000,
        surface: 0.9,
        size: 0.26,
        palette: ['#3f86ff', '#5fa8ff', '#4fbf73', '#c9b27c'],
        explode: [-16, 0, -2],
        labelAngle: 180,
        info: {
          summary:
            'The thin rocky skin we live on. Compared with the whole planet, it is thinner than the skin of an apple.',
          stats: [
            ['Under oceans', '5 to 10 km thick'],
            ['Under continents', '30 to 70 km thick'],
          ],
        },
      },
    ],
  });
}

import * as THREE from 'three';
import { createGlow, createShellParticles } from '../particles';
import { t, type Message } from '../../i18n';
import { collectMaterials, translated, type Model, type Part, type PartText } from './types';

export interface LayerSpec extends PartText {
  id: string;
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
}

export interface LayeredSpec {
  id: string;
  title: Message;
  subtitle: Message;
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
      size: layer.size ?? 0.15,
      opacity: layer.opacity ?? 1,
    });
    shells.push(shell);
    object.add(shell);
    root.add(object);

    // Hemispheres are "centred" on their dome, so pointing and labels land on them.
    const center = new THREE.Vector3(0, (layer.hemisphere ?? 0) * layer.radius * 0.45, 0);
    parts.push({
      id: layer.id,
      ...translated(layer),
      object,
      center,
      radius: layer.hemisphere ? layer.radius * 0.7 : layer.radius,
      ...(layer.labelAngle !== undefined ? { labelAngle: layer.labelAngle } : {}),
    });
  });

  if (spec.glow) root.add(createGlow(spec.glow.color, spec.glow.size));

  return {
    id: spec.id,
    title: t(spec.title),
    subtitle: t(spec.subtitle),
    root,
    parts,
    ...collectMaterials(root),
    defaultExplode: 0,
    tourExplode: 0.75,
    view: spec.view,
    usesTime: false,
    update({ spin, explode }) {
      spec.layers.forEach((layer, i) => {
        const part = parts[i];
        if (!part) return;
        const [x, y, z] = layer.explode;
        part.object.position.set(x * explode, y * explode, z * explode);
        const shell = shells[i];
        if (shell) shell.rotation.y += spin * (0.06 + i * 0.015);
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
    view: { distance: 60, elevation: 0.15 },
    layers: [
      {
        id: 'core',
        name: 'Core',
        radius: 2.4,
        inner: 0,
        count: 4160,
        palette: ['#ffffff', '#fffbe8', '#fff1b8'],
        explode: [-17, 1, 3],
        surface: 0.5,
        labelAngle: 0,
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
        count: 8320,
        palette: ['#ffe08a', '#ffc25a', '#fff0c0'],
        explode: [15, 1, 0],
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
        count: 6720,
        hemisphere: 1,
        palette: ['#ffb056', '#ff8a3a', '#ffd08a'],
        explode: [0, 12, -2],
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
        count: 6720,
        hemisphere: -1,
        palette: ['#ffb056', '#ff8a3a', '#ffd08a'],
        explode: [0, -12, -2],
        labelAngle: -20,
        info: {
          summary:
            'The tops of the rising cells make the visible surface, the photosphere, look grainy. Each granule is about the size of a large country.',
          stats: [
            ['Granule size', 'about 1,000 km across'],
            ['Granule lifetime', 'about 10 minutes'],
          ],
        },
      },
      {
        id: 'corona',
        name: 'Corona',
        radius: 12,
        inner: 8.4,
        count: 7200,
        surface: 0.3,
        size: 0.22,
        opacity: 0.55,
        palette: ['#fff1e0', '#ffd8b0', '#ffffff'],
        explode: [0, 0, -4],
        labelAngle: 150,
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
    glow: { color: '#5fa8ff', size: 26 },
    view: { distance: 60, elevation: 0.15 },
    layers: [
      {
        id: 'inner-core',
        name: 'Inner core',
        radius: 2.0,
        inner: 0,
        count: 3520,
        palette: ['#ffffff', '#fff4d6', '#ffe7a3'],
        explode: [0, 0, 3],
        surface: 0.55,
        labelAngle: 0,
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
        count: 6720,
        palette: ['#ffc061', '#ff9a3c', '#ffe08a'],
        explode: [-13, 0, 2],
        labelAngle: 180,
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
        id: 'mantle',
        name: 'Mantle',
        radius: 7.4,
        inner: 3.9,
        count: 12800,
        palette: ['#ff7a45', '#e8743b', '#f29a5c', '#ffb27a'],
        explode: [14, 0, 0],
        labelAngle: 0,
        info: {
          summary:
            'Hot rock that flows extremely slowly, a few centimetres a year. This churning moves the tectonic plates and feeds volcanic hotspots such as Hawaii and Iceland.',
          stats: [
            ['Thickness', 'about 2,900 km'],
            ['Share of volume', 'about 84%'],
          ],
        },
      },
      {
        id: 'crust-north',
        name: 'Crust (north)',
        radius: 8.4,
        inner: 7.7,
        count: 8000,
        hemisphere: 1,
        surface: 0.9,
        palette: ['#4f9bff', '#7fb8ff', '#5ccf86', '#e8f1ff', '#c9b27c'],
        explode: [0, 12, -2],
        labelAngle: 20,
        info: {
          summary:
            'The thin rocky skin we live on. Compared with the whole planet, it is thinner than the skin of an apple.',
          stats: [
            ['Under oceans', '5 to 10 km thick'],
            ['Under continents', '30 to 70 km thick'],
          ],
        },
      },
      {
        id: 'crust-south',
        name: 'Crust (south)',
        radius: 8.4,
        inner: 7.7,
        count: 8000,
        hemisphere: -1,
        surface: 0.9,
        palette: ['#4f9bff', '#7fb8ff', '#5ccf86', '#e8f1ff', '#c9b27c'],
        explode: [0, -12, -2],
        labelAngle: -20,
        info: {
          summary:
            'The crust is broken into about 15 large tectonic plates that drift a few centimetres a year, about as fast as fingernails grow.',
          stats: [['Major plates', 'about 15']],
        },
      },
    ],
  });
}

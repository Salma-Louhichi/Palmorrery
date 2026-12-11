import type { Plugin } from 'vite';

/**
 * Makes the site installable and usable offline: writes manifest.webmanifest and a service
 * worker (sw.js) that knows the exact files of this build.
 *
 * - The page itself: network first, so a new deploy shows at once; the cached copy offline.
 * - This build's scripts, styles and fonts: cached at install (small, and named by content
 *   hash, so they never go stale).
 * - MediaPipe's model and WASM (about 17 MB): cached the first time the camera starts, not
 *   before, so visitors who only use the mouse never download them.
 * - Never cached: api/*, version.json, and anything from another site.
 *
 * Every path is under the site's base (/Palmorrery/ on GitHub Pages).
 */

const manifest = (base: string) => ({
  name: 'Palmorrery: the solar system in the palm of your hand',
  short_name: 'Palmorrery',
  description:
    'A gesture-controlled 3D orrery: real planet positions, the Moon and eclipses, steered by your hand through the webcam.',
  start_url: base,
  scope: base,
  display: 'standalone',
  orientation: 'any',
  background_color: '#060914',
  theme_color: '#060914',
  categories: ['education', 'science'],
  icons: [
    { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
    { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
    {
      src: `${base}icons/maskable-512.png`,
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
});

function serviceWorker(version: string, base: string, precache: string[]): string {
  return `// Generated at build time by apps/web/pwa.ts.
const VERSION = ${JSON.stringify(version)};
const BASE = ${JSON.stringify(base)};
const SHELL = 'palmorrery-shell-' + VERSION;
const RUNTIME = 'palmorrery-runtime';
const PRECACHE = ${JSON.stringify(precache)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('palmorrery-shell-') && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(BASE)) return;
  const path = url.pathname.slice(BASE.length);
  if (path.startsWith('api/') || path === 'version.json') return;

  if (req.mode === 'navigate') {
    // The page: fresh when online, cached when not.
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put(BASE, copy));
          return res;
        })
        .catch(() => caches.match(BASE, { ignoreSearch: true })),
    );
    return;
  }
  // Everything else here is content-hashed or versioned: cache first. ignoreVary: module
  // scripts are requested with an Origin header, and servers that answer with Vary: Origin
  // would otherwise never match the copies cached at install.
  event.respondWith(
    caches.match(req, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && /^(assets|mediapipe|icons)\\//.test(path)) {
            const copy = res.clone();
            caches.open(RUNTIME).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
`;
}

export function pwa(version: () => string): Plugin {
  let base = '/';
  return {
    name: 'palmorrery-pwa',
    apply: 'build',
    configResolved(config) {
      base = config.base;
    },
    // Last, once Vite has dropped the empty scripts that only imported CSS: one missing file in
    // the list below and the service worker never installs.
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        this.emitFile({
          type: 'asset',
          fileName: 'manifest.webmanifest',
          source: `${JSON.stringify(manifest(base), null, 2)}\n`,
        });
        const files = Object.keys(bundle).filter(
          (f) =>
            !f.endsWith('.map') && !f.startsWith('_') && f !== 'version.json' && f !== 'index.html',
        );
        // Big lazy chunks (TensorFlow) and the fonts only Arabic needs are cached when first used
        // rather than at install.
        const small = files.filter((f) => {
          if (/\/(amiri-arabic|readex-pro)-/.test(f)) return false;
          const item = bundle[f];
          const size =
            item?.type === 'chunk'
              ? item.code.length
              : item?.type === 'asset'
                ? item.source.length
                : 0;
          return size < 300_000 || f.startsWith('assets/index-');
        });
        const precache = [
          base,
          `${base}manifest.webmanifest`,
          `${base}favicon.svg`,
          ...small.map((f) => `${base}${f}`),
        ];
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: serviceWorker(version(), base, precache),
        });
      },
    },
  };
}

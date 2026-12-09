import type { Plugin } from 'vite';

/**
 * The page's Content Security Policy. GitHub Pages can't send custom headers, so the build
 * puts it in a <meta> tag at the top of index.html. `vite preview` serves the same build, so
 * the browser tests run under exactly the policy the live site has.
 *
 * (A <meta> policy can't set frame-ancestors, and Pages can't send Permissions-Policy or
 * nosniff; a host with header support would add those.)
 */
const CSP = {
  'default-src': ["'self'"],
  // No eval. WebAssembly is compiled for MediaPipe only.
  'script-src': ["'self'", "'wasm-unsafe-eval'"],
  'worker-src': ["'self'", 'blob:'],
  // The page's own inline <style> (shown before CSS loads) and style attributes.
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:'],
  'font-src': ["'self'"],
  'connect-src': [
    "'self'",
    // Quran verses and translations (only after recitation is turned on).
    'https://api.alquran.cloud',
    // Classroom signalling (only once a class starts or is joined).
    'https://0.peerjs.com',
    'wss://0.peerjs.com',
  ],
  // Recitation audio.
  'media-src': ["'self'", 'blob:', 'https://cdn.islamic.network'],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'upgrade-insecure-requests': [],
};

export const CONTENT_SECURITY_POLICY = Object.entries(CSP)
  .map(([k, v]) => [k, ...v].join(' '))
  .join('; ');

/** Adds the policy to the built index.html (not in dev: the dev server injects scripts). */
export const contentSecurityPolicy = (): Plugin => ({
  name: 'palmorrery-csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
      injectTo: 'head-prepend',
    },
  ],
});

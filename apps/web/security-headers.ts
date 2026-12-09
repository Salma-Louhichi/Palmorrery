/**
 * Response headers for every page, in one place: written to dist/_headers for Netlify, and
 * served by `vite preview`, so the browser tests run under the same policy as the live site.
 */

/** Where the page may load from or talk to, and nothing else. */
const CSP = {
  'default-src': ["'self'"],
  // No eval. WebAssembly is compiled for MediaPipe only; blob: is the hand-tracking worker
  // loading MediaPipe's glue script as a module (see tracker.worker.ts).
  'script-src': ["'self'", "'wasm-unsafe-eval'", 'blob:'],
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
  'frame-ancestors': ["'none'"],
  'upgrade-insecure-requests': [],
};

export const CONTENT_SECURITY_POLICY = Object.entries(CSP)
  .map(([k, v]) => [k, ...v].join(' '))
  .join('; ');

export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

/** Netlify's _headers file. */
export function netlifyHeaders(): string {
  const all = Object.entries(SECURITY_HEADERS).map(([k, v]) => `  ${k}: ${v}`);
  const immutable = '  Cache-Control: public, max-age=31536000, immutable';
  return [
    '/*',
    ...all,
    '',
    '/mediapipe/*',
    immutable,
    '',
    '/assets/*',
    immutable,
    '',
    '/sw.js',
    '  Cache-Control: no-cache',
    '',
  ].join('\n');
}

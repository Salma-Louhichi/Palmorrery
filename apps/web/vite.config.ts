import { execSync } from 'node:child_process';
import { defineConfig, type Plugin } from 'vite';
import { pwa } from './pwa.ts';
import { netlifyHeaders, SECURITY_HEADERS } from './security-headers.ts';

/** The commit being built: Netlify's, GitHub's, or the local checkout's. */
function commit(): string {
  const fromEnv = process.env.COMMIT_REF ?? process.env.GITHUB_SHA;
  if (fromEnv) return fromEnv;
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'unknown';
  }
}

/**
 * Writes /version.json, so the post-deploy smoke test can wait until the live site is
 * serving the commit it is meant to check.
 */
const versionFile = (): Plugin => ({
  name: 'palmorrery-version',
  apply: 'build',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'version.json',
      source: `${JSON.stringify({ commit: commit(), builtAt: new Date().toISOString() })}\n`,
    });
    this.emitFile({ type: 'asset', fileName: '_headers', source: netlifyHeaders() });
  },
});

export default defineConfig({
  plugins: [versionFile(), pwa(commit)],
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 900,
  },
  server: { port: 5173 },
  preview: { port: 4173, strictPort: true, headers: SECURITY_HEADERS },
});

// Builds the publishable package into dist/package: plain ES modules with type definitions,
// so it works in Node and every bundler. The workspace itself keeps using the TypeScript
// sources directly. Publish with: npm publish packages/gesture-engine/dist/package
import { execSync } from 'node:child_process';
import { copyFileSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const out = join(root, 'dist/package');
rmSync(join(root, 'dist'), { recursive: true, force: true });
execSync('npx tsc -p tsconfig.build.json', { cwd: root, stdio: 'inherit' });

// Node's ES modules need file extensions on relative imports: './vec' → './vec.js'.
const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
for (const file of walk(out).filter((f) => /\.(js|d\.ts)$/.test(f))) {
  const code = readFileSync(file, 'utf8').replace(
    /((?:from|import)\s*\(?\s*['"])(\.{1,2}\/[^'"]+?)(['"])/g,
    (m, a, path, b) => (path.endsWith('.js') ? m : `${a}${path}.js${b}`),
  );
  writeFileSync(file, code);
}

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const published = {
  name: pkg.name,
  version: pkg.version,
  description: pkg.description,
  license: pkg.license,
  author: 'Salma Louhichi',
  repository: {
    type: 'git',
    url: 'git+https://github.com/Salma-Louhichi/Palmorrery.git',
    directory: 'packages/gesture-engine',
  },
  homepage: 'https://github.com/Salma-Louhichi/Palmorrery/tree/main/packages/gesture-engine#readme',
  bugs: 'https://github.com/Salma-Louhichi/Palmorrery/issues',
  type: 'module',
  main: './index.js',
  types: './index.d.ts',
  exports: { '.': { types: './index.d.ts', import: './index.js' } },
  sideEffects: false,
  keywords: pkg.keywords,
  engines: { node: '>=18' },
  publishConfig: { access: 'public' },
};
writeFileSync(join(out, 'package.json'), `${JSON.stringify(published, null, 2)}\n`);
copyFileSync(join(root, 'README.md'), join(out, 'README.md'));
copyFileSync(join(root, '../../LICENSE'), join(out, 'LICENSE'));
console.log(`Built ${pkg.name}@${pkg.version} in ${out}`);

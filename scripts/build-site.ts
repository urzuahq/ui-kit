import fs from 'node:fs';
import path from 'node:path';

import { build } from 'esbuild';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, '_site');
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, 'package.json'), 'utf8')
) as { version: string };
const version = process.env.KIT_VERSION ?? `v${pkg.version}`;

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

await build({
  entryPoints: [path.join(root, 'gallery/gallery.ts')],
  outfile: path.join(out, 'gallery.js'),
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  sourcemap: true,
  define: { __VERSION__: JSON.stringify(version) },
});

const copies: [string, string][] = [
  ['gallery/index.html', 'index.html'],
  ['gallery/gallery.css', 'gallery.css'],
  ['dist/ui-kit.css', 'ui-kit.css'],
  ['dist/ui-kit.js', 'ui-kit.js'],
  ['build/css/tokens.css', 'tokens.css'],
  ['build/css/tokens.json', 'tokens.json'],
  ['build/tailwind/preset.js', 'tailwind.preset.js'],
  ['build/tailwind/theme.css', 'tailwind.theme.css'],
];
for (const [from, to] of copies) {
  const source = path.join(root, from);
  if (!fs.existsSync(source)) {
    throw new Error(`Missing ${from}; run pnpm build first`);
  }
  fs.copyFileSync(source, path.join(out, to));
}
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`Gallery ${version} written to _site/`);

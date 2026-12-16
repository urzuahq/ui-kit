import path from 'node:path';

import { checkContrast } from '../src/tokens/check';
import { loadTokenLayers } from '../src/tokens/load';

const results = checkContrast(
  loadTokenLayers(path.resolve(import.meta.dirname, '../tokens'))
);
const failures = results.filter(r => !r.pass);
const verbose = process.argv.includes('--all');

for (const r of verbose ? results : failures) {
  const mark = r.pass ? 'pass' : 'FAIL';
  console.log(
    `${mark}  ${r.theme.padEnd(9)} ${r.ratio.toFixed(2).padStart(5)}:1 (min ${r.min})  ${r.fg} on ${r.on.join(' over ')}  [${r.use}]`
  );
}
console.log(
  `${results.length - failures.length}/${results.length} contrast pairs meet WCAG AA.`
);
process.exit(failures.length ? 1 : 0);

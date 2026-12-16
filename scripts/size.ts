import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const root = path.resolve(import.meta.dirname, '..');

interface Budget {
  raw: number;
  gzip: number;
}

const budgets = JSON.parse(
  fs.readFileSync(path.join(root, 'size-budget.json'), 'utf8')
) as Record<string, Budget>;

const kb = (n: number): string => `${(n / 1024).toFixed(1)} KB`;

const rows: string[][] = [['File', 'Raw', 'Budget', 'Gzip', 'Budget', '']];
let failed = false;

for (const [file, budget] of Object.entries(budgets)) {
  const target = path.join(root, file);
  if (!fs.existsSync(target)) {
    throw new Error(`Missing ${file}; run pnpm build first`);
  }
  const bytes = fs.readFileSync(target);
  const raw = bytes.length;
  const gzip = gzipSync(bytes, { level: 9 }).length;
  const over = raw > budget.raw || gzip > budget.gzip;
  failed ||= over;
  rows.push([
    file,
    kb(raw),
    kb(budget.raw),
    kb(gzip),
    kb(budget.gzip),
    over ? 'OVER' : 'ok',
  ]);
}

const widths = rows[0]!.map((_, i) => Math.max(...rows.map(r => r[i]!.length)));
for (const row of rows) {
  const line = row.map((cell, i) => cell.padEnd(widths[i]!)).join('  ');
  console.log(line.trimEnd());
}

const bundle = fs.readFileSync(path.join(root, 'dist/ui-kit.js'), 'utf8');
const maps = [...bundle.matchAll(/sourceMappingURL=(\S+)/g)].map(m => m[1]);
if (maps.length !== 1 || !fs.existsSync(path.join(root, 'dist', maps[0]!))) {
  console.error(
    `dist/ui-kit.js must reference exactly one shipped source map; found ${JSON.stringify(maps)}.`
  );
  failed = true;
}

if (failed) {
  console.error(
    'Size budget exceeded. Trim the bundle or raise size-budget.json.'
  );
  process.exit(1);
}

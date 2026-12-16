import { describe, expect, it } from 'vitest';

import { fileKind, parseUnifiedDiff, splitRows } from './parse';

const PATCH = `diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -3,4 +3,5 @@ function a() {
 keep
-old one
-old two
+new one
+new two
+new three
 tail
diff --git a/new.sql b/new.sql
--- /dev/null
+++ b/new.sql
@@ -0,0 +1,1 @@
+create table t ();
`;

describe('parseUnifiedDiff', () => {
  it('reads files, counts and numbered lines', () => {
    const [a, sql] = parseUnifiedDiff(PATCH);
    expect(a?.path).toBe('src/a.ts');
    expect(a?.added).toBe(3);
    expect(a?.removed).toBe(2);
    const lines = a?.hunks[0]?.lines ?? [];
    expect(lines[0]).toEqual({ kind: 'ctx', text: 'keep', oldNo: 3, newNo: 3 });
    expect(lines[1]).toMatchObject({ kind: 'del', oldNo: 4, newNo: null });
    expect(lines[3]).toMatchObject({ kind: 'add', oldNo: null, newNo: 4 });
    expect(lines.at(-1)).toEqual({
      kind: 'ctx',
      text: 'tail',
      oldNo: 6,
      newNo: 7,
    });
    expect(sql?.path).toBe('new.sql');
    expect(sql?.oldPath).toBeNull();
  });

  it('reads a plain unified diff without git headers', () => {
    const [f] = parseUnifiedDiff('--- a/x\n+++ b/x\n@@ -1 +1 @@\n-a\n+b\n');
    expect(f?.path).toBe('x');
    expect(f?.hunks[0]?.lines).toHaveLength(2);
  });
});

describe('splitRows', () => {
  it('pairs deletions with additions', () => {
    const hunk = parseUnifiedDiff(PATCH)[0]?.hunks[0];
    const rows = hunk ? splitRows(hunk) : [];
    expect(rows.map(([l, r]) => [l?.text ?? null, r?.text ?? null])).toEqual([
      ['keep', 'keep'],
      ['old one', 'new one'],
      ['old two', 'new two'],
      [null, 'new three'],
      ['tail', 'tail'],
    ]);
  });
});

describe('fileKind', () => {
  it.each([
    ['pnpm-lock.yaml', 'generated'],
    ['web/dist/app.js', 'generated'],
    ['src/a.test.ts', 'test'],
    ['tests/api_test.go', 'test'],
    ['src/a.ts', 'source'],
  ])('%s → %s', (path, kind) => {
    expect(fileKind(path)).toBe(kind);
  });
});

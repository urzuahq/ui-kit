export type LineKind = 'add' | 'del' | 'ctx';

export interface DiffLine {
  kind: LineKind;
  text: string;
  oldNo: number | null;
  newNo: number | null;
}

export interface DiffHunk {
  header: string;
  lines: DiffLine[];
}

export interface DiffFile {
  path: string;
  oldPath: string | null;
  added: number;
  removed: number;
  hunks: DiffHunk[];
  binary: boolean;
}

const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/;

function cleanPath(raw: string): string | null {
  const path = raw.trim().replace(/\t.*$/, '');
  if (path === '/dev/null') return null;
  return path.replace(/^[ab]\//, '');
}

/** Parses `git diff` / unified diff text into files, hunks and numbered lines. */
export function parseUnifiedDiff(text: string): DiffFile[] {
  const files: DiffFile[] = [];
  let file: DiffFile | null = null;
  let hunk: DiffHunk | null = null;
  let oldNo = 0;
  let newNo = 0;

  const start = (path: string, oldPath: string | null): DiffFile => {
    const next: DiffFile = {
      path,
      oldPath,
      added: 0,
      removed: 0,
      hunks: [],
      binary: false,
    };
    files.push(next);
    hunk = null;
    return next;
  };

  for (const line of text
    .replace(/\r\n/g, '\n')
    .replace(/\n+$/, '')
    .split('\n')) {
    if (line.startsWith('diff --git ')) {
      const m = /^diff --git a\/(.+) b\/(.+)$/.exec(line);
      file = start(m?.[2] ?? '', m?.[1] ?? null);
      continue;
    }
    if (line.startsWith('--- ') && (!hunk || !file)) {
      const oldPath = cleanPath(line.slice(4));
      if (!file) file = start(oldPath ?? '', oldPath);
      else file.oldPath = oldPath;
      continue;
    }
    if (line.startsWith('+++ ') && file && !hunk) {
      const path = cleanPath(line.slice(4));
      file.path = path ?? file.oldPath ?? file.path;
      continue;
    }
    if (line.startsWith('Binary files') && file) {
      file.binary = true;
      continue;
    }
    const h = HUNK.exec(line);
    if (h && file) {
      oldNo = Number(h[1]);
      newNo = Number(h[2]);
      hunk = { header: line, lines: [] };
      file.hunks.push(hunk);
      continue;
    }
    if (!hunk || !file) continue;
    const current: DiffHunk = hunk;
    if (line.startsWith('+')) {
      current.lines.push({
        kind: 'add',
        text: line.slice(1),
        oldNo: null,
        newNo: newNo++,
      });
      file.added += 1;
    } else if (line.startsWith('-')) {
      current.lines.push({
        kind: 'del',
        text: line.slice(1),
        oldNo: oldNo++,
        newNo: null,
      });
      file.removed += 1;
    } else if (line.startsWith(' ') || line === '') {
      current.lines.push({
        kind: 'ctx',
        text: line.slice(1),
        oldNo: oldNo++,
        newNo: newNo++,
      });
    }
  }
  return files;
}

const GENERATED = [
  /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|Cargo\.lock|go\.sum|poetry\.lock)$/,
  /(^|\/)(dist|build|vendor|node_modules)\//,
  /\.min\.(js|css)$/,
  /\.snap$/,
  /\.(map|lock)$/,
];
const TESTS = [
  /(^|\/)(__tests__|tests?|spec)\//,
  /\.(test|spec)\.[cm]?[jt]sx?$/,
  /_test\.(go|rs|py)$/,
];

export function fileKind(path: string): 'generated' | 'test' | 'source' {
  if (GENERATED.some(r => r.test(path))) return 'generated';
  if (TESTS.some(r => r.test(path))) return 'test';
  return 'source';
}

/** Pairs deletions with additions for side-by-side rows. */
export function splitRows(
  hunk: DiffHunk
): [DiffLine | null, DiffLine | null][] {
  const rows: [DiffLine | null, DiffLine | null][] = [];
  let dels: DiffLine[] = [];
  let adds: DiffLine[] = [];
  const flush = (): void => {
    const n = Math.max(dels.length, adds.length);
    for (let i = 0; i < n; i += 1)
      rows.push([dels[i] ?? null, adds[i] ?? null]);
    dels = [];
    adds = [];
  };
  for (const line of hunk.lines) {
    if (line.kind === 'del') dels.push(line);
    else if (line.kind === 'add') adds.push(line);
    else {
      flush();
      rows.push([line, line]);
    }
  }
  flush();
  return rows;
}

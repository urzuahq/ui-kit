/** Short, tabular-friendly age: 45s, 12m, 3h20m, 2d4h. */
export function formatAge(ms: number): string {
  const safe = Number.isFinite(ms) && ms > 0 ? ms : 0;
  const s = Math.floor(safe / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h}h${m % 60}m` : `${h}h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d}d${h % 24}h` : `${d}d`;
}

/**
 * Parses a `since` attribute: epoch ms, an ISO date, or seconds ago as a
 * negative number ("-90"), which keeps server-rendered markup simple.
 */
export function parseSince(
  value: string | null | undefined,
  now: number = Date.now()
): number | null {
  if (value == null || value.trim() === '') return null;
  const v = value.trim();
  if (/^-\d+(\.\d+)?$/.test(v)) return now + Number(v) * 1000;
  if (/^\d+$/.test(v)) return Number(v);
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

type Tick = (now: number) => void;
const subscribers = new Set<Tick>();
let timer: ReturnType<typeof setInterval> | null = null;

function run(): void {
  if (typeof document !== 'undefined' && document.hidden) return;
  const now = Date.now();
  for (const fn of subscribers) fn(now);
}

/** One shared 1s ticker for every live timer on the page; skips work while the tab is hidden. */
export function onTick(fn: Tick): () => void {
  subscribers.add(fn);
  if (!timer) timer = setInterval(run, 1000);
  return () => {
    subscribers.delete(fn);
    if (subscribers.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

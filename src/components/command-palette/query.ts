import { stateInfo } from '../../states';

export type FilterKey = 's' | 'a' | 'm' | 'pr';

export interface PaletteQuery {
  /** `s:needs` — a state id prefix, a section or a tone. */
  s: string[];
  /** `a:billing` — part of an agent name. */
  a: string[];
  /** `m:devbox` — part of a machine name. */
  m: string[];
  /** `#412` — a PR number prefix. */
  pr: string[];
  /** Every other word must appear in the item's text. */
  text: string[];
}

export const FILTER_LABEL: Record<FilterKey, string> = {
  s: 'State',
  a: 'Agent',
  m: 'Machine',
  pr: 'PR',
};

export function parseQuery(input: string): PaletteQuery {
  const q: PaletteQuery = { s: [], a: [], m: [], pr: [], text: [] };
  for (const raw of input.trim().toLowerCase().split(/\s+/)) {
    if (!raw) continue;
    const filter = /^([sam]):(.+)$/.exec(raw);
    if (filter?.[1] && filter[2]) {
      q[filter[1] as 's' | 'a' | 'm'].push(filter[2]);
    } else if (/^#\d+$/.test(raw)) {
      q.pr.push(raw.slice(1));
    } else {
      q.text.push(raw);
    }
  }
  return q;
}

export interface PaletteItemData {
  text: string;
  state?: string;
  agent?: string;
  machine?: string;
  pr?: string;
}

function stateMatches(state: string | undefined, want: string): boolean {
  if (!state) return false;
  const info = stateInfo(state);
  return state.startsWith(want) || info.section === want || info.tone === want;
}

/** Filters of one kind are OR'd; different kinds and words are AND'd. */
export function matchesQuery(item: PaletteItemData, q: PaletteQuery): boolean {
  const any = (wants: string[], test: (w: string) => boolean): boolean =>
    wants.length === 0 || wants.some(test);
  const text = item.text.toLowerCase();
  return (
    any(q.s, w => stateMatches(item.state, w)) &&
    any(q.a, w => (item.agent ?? '').toLowerCase().includes(w)) &&
    any(q.m, w => (item.machine ?? '').toLowerCase().includes(w)) &&
    any(q.pr, w => (item.pr ?? '').startsWith(w)) &&
    q.text.every(w => text.includes(w))
  );
}

export function hasFilters(q: PaletteQuery): boolean {
  return q.s.length + q.a.length + q.m.length + q.pr.length > 0;
}

import { type SectionId, SECTIONS, stateInfo } from '../../states';

export interface SessionLike {
  id: string;
  state: string;
  /** When the session entered its current state (epoch ms); null if unknown. */
  since: number | null;
  pinned?: boolean;
}

export interface SessionGroup<T extends SessionLike> {
  id: SectionId;
  label: string;
  items: T[];
}

/** Sections where waiting time matters sort oldest first; the rest keep input order. */
const OLDEST_FIRST = new Set<SectionId>(['needs', 'review']);

export function sectionOf(session: SessionLike): SectionId {
  return session.pinned ? 'pinned' : stateInfo(session.state).section;
}

/**
 * Groups sessions into the fixed section order: Pinned, Needs you,
 * Ready for review, Working, Completed, More. Empty sections are dropped.
 * Within Needs you, the state precedence breaks ties after age. `compare`
 * replaces the order inside every section; the sections stay where they are.
 */
export function groupSessions<T extends SessionLike>(
  sessions: readonly T[],
  compare: ((a: T, b: T) => number) | null = null
): SessionGroup<T>[] {
  const buckets = new Map<SectionId, T[]>();
  for (const s of sessions) {
    const id = sectionOf(s);
    const bucket = buckets.get(id);
    if (bucket) bucket.push(s);
    else buckets.set(id, [s]);
  }
  return SECTIONS.flatMap(section => {
    const items = buckets.get(section.id);
    if (!items?.length) return [];
    const oldestFirst = (a: T, b: T): number =>
      (a.since ?? Infinity) - (b.since ?? Infinity) ||
      stateInfo(a.state).precedence - stateInfo(b.state).precedence;
    const order =
      compare ?? (OLDEST_FIRST.has(section.id) ? oldestFirst : null);
    const sorted = order ? [...items].sort(order) : items;
    return [{ id: section.id, label: section.label, items: sorted }];
  });
}

export interface SessionCounts {
  needs: number;
  review: number;
  working: number;
  completed: number;
  total: number;
}

export function countSessions(sessions: readonly SessionLike[]): SessionCounts {
  const counts: SessionCounts = {
    needs: 0,
    review: 0,
    working: 0,
    completed: 0,
    total: sessions.length,
  };
  for (const s of sessions) {
    const section = stateInfo(s.state).section;
    if (section === 'needs') counts.needs += 1;
    else if (section === 'review') counts.review += 1;
    else if (section === 'working') counts.working += 1;
    else if (section === 'completed') counts.completed += 1;
  }
  return counts;
}

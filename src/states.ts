export type StateId =
  | 'failed'
  | 'needs-approval'
  | 'needs-answer'
  | 'ready'
  | 'unverified'
  | 'working'
  | 'starting'
  | 'sleeping'
  | 'landing'
  | 'merged'
  | 'done'
  | 'stopped'
  | 'idle'
  | 'offline';

export type SectionId =
  'pinned' | 'needs' | 'review' | 'working' | 'completed' | 'more';

export type Tone =
  'error' | 'needs' | 'done' | 'working' | 'muted' | 'merged' | 'idle';

export type Motion = 'none' | 'arrival' | 'spin' | 'breathe';

export interface StateInfo {
  id: StateId;
  label: string;
  precedence: number;
  section: SectionId;
  tone: Tone;
  glyph: string;
  motion: Motion;
}

/** The 14 session states, in precedence order: a group shows its loudest. */
export const STATES: readonly StateInfo[] = [
  {
    id: 'failed',
    label: 'Failed',
    precedence: 1,
    section: 'needs',
    tone: 'error',
    glyph: 'triangle',
    motion: 'none',
  },
  {
    id: 'needs-approval',
    label: 'Needs approval',
    precedence: 2,
    section: 'needs',
    tone: 'needs',
    glyph: 'shield',
    motion: 'arrival',
  },
  {
    id: 'needs-answer',
    label: 'Needs answer',
    precedence: 3,
    section: 'needs',
    tone: 'needs',
    glyph: 'bubble',
    motion: 'arrival',
  },
  {
    id: 'ready',
    label: 'Ready for review',
    precedence: 4,
    section: 'review',
    tone: 'done',
    glyph: 'check-circle',
    motion: 'none',
  },
  {
    id: 'unverified',
    label: 'Unverified',
    precedence: 5,
    section: 'review',
    tone: 'needs',
    glyph: 'dashed-ring',
    motion: 'none',
  },
  {
    id: 'working',
    label: 'Working',
    precedence: 6,
    section: 'working',
    tone: 'working',
    glyph: 'arc',
    motion: 'spin',
  },
  {
    id: 'starting',
    label: 'Starting',
    precedence: 7,
    section: 'working',
    tone: 'working',
    glyph: 'dotted-ring',
    motion: 'breathe',
  },
  {
    id: 'sleeping',
    label: 'Sleeping',
    precedence: 8,
    section: 'working',
    tone: 'muted',
    glyph: 'asterisk',
    motion: 'none',
  },
  {
    id: 'landing',
    label: 'Landing',
    precedence: 9,
    section: 'working',
    tone: 'merged',
    glyph: 'merge-outline',
    motion: 'none',
  },
  {
    id: 'merged',
    label: 'Merged',
    precedence: 10,
    section: 'completed',
    tone: 'merged',
    glyph: 'merge',
    motion: 'none',
  },
  {
    id: 'done',
    label: 'Done',
    precedence: 11,
    section: 'completed',
    tone: 'muted',
    glyph: 'check',
    motion: 'none',
  },
  {
    id: 'stopped',
    label: 'Stopped',
    precedence: 12,
    section: 'completed',
    tone: 'muted',
    glyph: 'square',
    motion: 'none',
  },
  {
    id: 'idle',
    label: 'Idle',
    precedence: 13,
    section: 'more',
    tone: 'idle',
    glyph: 'ring',
    motion: 'none',
  },
  {
    id: 'offline',
    label: 'Offline',
    precedence: 14,
    section: 'more',
    tone: 'idle',
    glyph: 'slashed-ring',
    motion: 'none',
  },
];

export const SECTIONS: readonly { id: SectionId; label: string }[] = [
  { id: 'pinned', label: 'Pinned' },
  { id: 'needs', label: 'Needs you' },
  { id: 'review', label: 'Ready for review' },
  { id: 'working', label: 'Working' },
  { id: 'completed', label: 'Completed' },
  { id: 'more', label: 'More' },
];

const byId = new Map<string, StateInfo>(STATES.map(s => [s.id, s]));

export function isStateId(value: unknown): value is StateId {
  return typeof value === 'string' && byId.has(value);
}

export function stateInfo(id: string | null | undefined): StateInfo {
  return byId.get(id ?? '') ?? (byId.get('idle') as StateInfo);
}

export function loudestState(ids: Iterable<string>): StateId | null {
  let best: StateInfo | null = null;
  for (const id of ids) {
    const s = byId.get(id);
    if (s && (!best || s.precedence < best.precedence)) best = s;
  }
  return best?.id ?? null;
}

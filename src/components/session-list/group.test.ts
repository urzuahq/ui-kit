import { describe, expect, it } from 'vitest';

import { countSessions, groupSessions } from './group';

const s = (
  id: string,
  state: string,
  since: number | null,
  pinned = false
) => ({
  id,
  state,
  since,
  pinned,
});

describe('groupSessions', () => {
  it('uses the fixed section order and drops empty sections', () => {
    const groups = groupSessions([
      s('a', 'done', 1),
      s('b', 'working', 2),
      s('c', 'needs-answer', 3),
      s('d', 'idle', 4),
      s('e', 'ready', 5),
      s('f', 'working', 6, true),
    ]);
    expect(groups.map(g => g.id)).toEqual([
      'pinned',
      'needs',
      'review',
      'working',
      'completed',
      'more',
    ]);
  });

  it('puts the oldest waiting first in Needs you', () => {
    const [needs] = groupSessions([
      s('new', 'needs-answer', 300),
      s('old', 'needs-approval', 100),
      s('mid', 'failed', 200),
    ]);
    expect(needs?.items.map(i => i.id)).toEqual(['old', 'mid', 'new']);
  });

  it('breaks age ties by precedence and puts unknown ages last', () => {
    const [needs] = groupSessions([
      s('unknown', 'failed', null),
      s('answer', 'needs-answer', 100),
      s('approval', 'needs-approval', 100),
    ]);
    expect(needs?.items.map(i => i.id)).toEqual([
      'approval',
      'answer',
      'unknown',
    ]);
  });

  it('keeps input order in Working', () => {
    const groups = groupSessions([s('x', 'working', 5), s('y', 'starting', 1)]);
    expect(groups[0]?.items.map(i => i.id)).toEqual(['x', 'y']);
  });
});

describe('countSessions', () => {
  it('counts by section', () => {
    expect(
      countSessions([
        s('a', 'needs-answer', 1),
        s('b', 'failed', 1),
        s('c', 'working', 1),
        s('d', 'merged', 1),
        s('e', 'idle', 1),
      ])
    ).toEqual({ needs: 2, review: 0, working: 1, completed: 1, total: 5 });
  });
});

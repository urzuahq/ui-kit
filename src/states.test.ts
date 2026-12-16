import { describe, expect, it } from 'vitest';

import { loudestState, SECTIONS, stateInfo, STATES } from './states';

describe('states', () => {
  it('has 14 states with unique, contiguous precedence', () => {
    expect(STATES).toHaveLength(14);
    expect(STATES.map(s => s.precedence)).toEqual(
      Array.from({ length: 14 }, (_, i) => i + 1)
    );
    expect(new Set(STATES.map(s => s.id)).size).toBe(14);
  });

  it('gives every state a text label and a known section', () => {
    const sections = new Set(SECTIONS.map(s => s.id));
    for (const s of STATES) {
      expect(s.label.trim()).not.toBe('');
      expect(sections.has(s.section)).toBe(true);
    }
  });

  it('picks the loudest state of a group', () => {
    expect(loudestState(['working', 'needs-answer', 'done'])).toBe(
      'needs-answer'
    );
    expect(loudestState(['done', 'failed'])).toBe('failed');
    expect(loudestState(['nope'])).toBeNull();
  });

  it('falls back to idle for unknown ids', () => {
    expect(stateInfo('mystery').id).toBe('idle');
  });
});

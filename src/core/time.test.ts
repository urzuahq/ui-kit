import { describe, expect, it } from 'vitest';

import { formatAge, parseSince } from './time';

describe('formatAge', () => {
  it.each([
    [0, '0s'],
    [45_000, '45s'],
    [12 * 60_000, '12m'],
    [3 * 3_600_000, '3h'],
    [3 * 3_600_000 + 20 * 60_000, '3h20m'],
    [52 * 3_600_000, '2d4h'],
    [-5, '0s'],
  ])('%i ms → %s', (ms, text) => {
    expect(formatAge(ms)).toBe(text);
  });
});

describe('parseSince', () => {
  const now = 1_000_000_000_000;

  it('reads negative seconds as "seconds ago"', () => {
    expect(parseSince('-90', now)).toBe(now - 90_000);
  });

  it('reads epoch ms and ISO dates', () => {
    expect(parseSince('1700000000000', now)).toBe(1_700_000_000_000);
    expect(parseSince('2026-12-16T00:00:00Z', now)).toBe(
      Date.parse('2026-12-16T00:00:00Z')
    );
  });

  it('returns null for empty or invalid input', () => {
    expect(parseSince(null, now)).toBeNull();
    expect(parseSince('', now)).toBeNull();
    expect(parseSince('soon', now)).toBeNull();
  });
});

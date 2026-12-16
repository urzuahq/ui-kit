import { describe, expect, it } from 'vitest';

import { hasFilters, matchesQuery, parseQuery } from './query';

describe('parseQuery', () => {
  it('splits filters from words', () => {
    expect(parseQuery('s:needs a:Billing m:devbox #412 migrate db')).toEqual({
      s: ['needs'],
      a: ['billing'],
      m: ['devbox'],
      pr: ['412'],
      text: ['migrate', 'db'],
    });
    expect(hasFilters(parseQuery('just words'))).toBe(false);
  });
});

describe('matchesQuery', () => {
  const item = {
    text: 'Run migration on staging',
    state: 'needs-approval',
    agent: 'billing-worker',
    machine: 'devbox2',
    pr: '412',
  };
  it('matches state by id prefix, section or tone', () => {
    expect(matchesQuery(item, parseQuery('s:needs'))).toBe(true);
    expect(matchesQuery(item, parseQuery('s:needs-approval'))).toBe(true);
    expect(matchesQuery(item, parseQuery('s:working'))).toBe(false);
  });
  it('ORs one kind and ANDs across kinds', () => {
    expect(matchesQuery(item, parseQuery('a:search a:billing'))).toBe(true);
    expect(matchesQuery(item, parseQuery('a:billing m:laptop'))).toBe(false);
    expect(matchesQuery(item, parseQuery('#41 staging'))).toBe(true);
    expect(matchesQuery(item, parseQuery('#5'))).toBe(false);
    expect(matchesQuery(item, parseQuery('staging prod'))).toBe(false);
  });
});

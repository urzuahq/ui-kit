import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import { summariseHub } from './hub-tile';

afterEach(() => {
  document.body.replaceChildren();
});

const now = Date.UTC(2026, 11, 16, 14);
const sessions = [
  { id: 'a', title: 'billing-worker', state: 'working' },
  { id: 'b', title: 'docs-site', state: 'needs-answer', since: now - 60_000 },
  {
    id: 'c',
    title: 'search-indexer',
    state: 'needs-approval',
    since: now - 600_000,
  },
  { id: 'd', title: 'api', state: 'done' },
];

describe('summariseHub', () => {
  it('leads with the oldest waiting session', () => {
    const s = summariseHub(sessions, now);
    expect(s.waiting).toBe(2);
    expect(s.lead?.id).toBe('c');
    expect(s.label).toBe('Need you');
    expect(s.tone).toBe('needs');
    expect(s.ordered.map(x => x.id)).toEqual(['c', 'b', 'a', 'd']);
  });

  it('falls back to working, then all clear', () => {
    expect(
      summariseHub([sessions[0] as (typeof sessions)[0]], now)
    ).toMatchObject({ waiting: 0, label: 'Working', tone: 'working' });
    expect(
      summariseHub([sessions[3] as (typeof sessions)[0]], now)
    ).toMatchObject({ label: 'All clear', tone: 'done' });
    expect(summariseHub([], now)).toMatchObject({
      label: 'No sessions',
      lead: null,
    });
  });

  it('glows red when a waiting session failed', () => {
    const s = summariseHub(
      [...sessions, { id: 'e', title: 'infra', state: 'failed', since: now }],
      now
    );
    expect(s.tone).toBe('error');
  });
});

describe('<uk-hub-tile>', () => {
  it('renders count, lead and eight pips', () => {
    const tile = render(
      `<uk-hub-tile sessions='${JSON.stringify(sessions)}'></uk-hub-tile>`
    );
    expect(tile.querySelector('.uk-hub__count')?.textContent).toBe('2');
    expect(tile.querySelector('.uk-hub__lead')?.textContent).toBe(
      'search-indexer · Needs approval'
    );
    expect(tile.querySelectorAll('.uk-hub__pip').length).toBe(4);
    expect(tile.querySelectorAll('.uk-hub__pip--empty').length).toBe(4);
    expect(tile.querySelector('button')?.hasAttribute('aria-label')).toBe(
      false
    );
    expect(tile.querySelector('button')?.textContent).toContain(
      'search-indexer · Needs approval'
    );
  });

  it('shows +N past eight and opens the lead on tap', () => {
    const many = Array.from({ length: 11 }, (_, i) => ({
      id: `s${i}`,
      title: `s${i}`,
      state: 'working',
    }));
    const tile = render(
      `<uk-hub-tile sessions='${JSON.stringify(many)}'></uk-hub-tile>`
    );
    expect(tile.querySelector('.uk-hub__more')?.textContent).toBe('+3');
    let opened = '';
    tile.addEventListener(
      'uk-open',
      e => (opened = (e as CustomEvent<{ id: string }>).detail.id)
    );
    tile.querySelector('button')?.click();
    expect(opened).toBe('s0');
  });
});

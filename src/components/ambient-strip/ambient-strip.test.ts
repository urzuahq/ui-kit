import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { AmbientStrip } from './ambient-strip';
import { allWorking, ambientSummary } from './ambient-strip';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const mixed = [
  { id: 'a', title: 'billing-worker', state: 'working' },
  { id: 'b', title: 'docs-site', state: 'needs-answer' },
  { id: 'c', title: 'search-indexer', state: 'needs-approval' },
  { id: 'd', title: 'api', state: 'ready' },
];

describe('ambientSummary', () => {
  it('counts what needs you first', () => {
    expect(ambientSummary(mixed)).toBe('2 need you · 1 to review · 1 working');
    expect(ambientSummary([])).toBe('No sessions');
    expect(allWorking([mixed[0] as (typeof mixed)[0]])).toBe(true);
    expect(allWorking(mixed)).toBe(false);
  });
});

describe('<uk-ambient-strip>', () => {
  it('shows loudest glyphs first with a needs count', () => {
    const strip = render(
      `<uk-ambient-strip sessions='${JSON.stringify(mixed)}'></uk-ambient-strip>`
    );
    const states = [
      ...strip.querySelectorAll('.uk-ambient__dots .uk-glyph'),
    ].map(g => g.getAttribute('data-state'));
    expect(states[0]).toMatch(/^needs/);
    expect(strip.querySelector('.uk-ambient__count')?.textContent).toBe('2');
    expect(strip.querySelector('.uk-ambient__summary')?.textContent).toBe(
      '2 need you · 1 to review · 1 working'
    );
  });

  it('merges into one bar when everything is working', () => {
    const strip = render(
      `<uk-ambient-strip sessions='[{"id":"a","title":"x","state":"working"},{"id":"b","title":"y","state":"working"}]'></uk-ambient-strip>`
    );
    expect(strip.querySelector('.uk-ambient__bar')).not.toBeNull();
    expect(strip.querySelector('.uk-ambient__dots')).toBeNull();
    expect(strip.textContent).toContain('2 working');
  });

  it('peeks after a delay and fires uk-open from a row', () => {
    const strip = render(
      `<uk-ambient-strip sessions='${JSON.stringify(mixed)}'></uk-ambient-strip>`
    ) as AmbientStrip;
    strip.dispatchEvent(new PointerEvent('pointerenter'));
    vi.advanceTimersByTime(300);
    expect(strip.peekOpen).toBe(false);
    vi.advanceTimersByTime(100);
    expect(strip.peekOpen).toBe(true);
    let opened = '';
    strip.addEventListener(
      'uk-open',
      e => (opened = (e as CustomEvent<{ id: string }>).detail.id)
    );
    (
      strip.querySelector('.uk-ambient__peek li[data-id="c"]') as HTMLElement
    ).click();
    expect(opened).toBe('c');
    strip.dispatchEvent(new PointerEvent('pointerleave'));
    expect(strip.peekOpen).toBe(false);
  });
});

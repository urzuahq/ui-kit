import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import { parseValues, type Sparkline, summary, trendOf } from './sparkline';

afterEach(() => {
  document.body.replaceChildren();
});

function pointsOf(host: HTMLElement): [number, number][] {
  const raw = host.querySelector('polyline')?.getAttribute('points') ?? '';
  return raw.split(' ').map(p => p.split(',').map(Number) as [number, number]);
}

describe('helpers', () => {
  it('parses values and drops junk', () => {
    expect(parseValues('3, 5,x,,4')).toEqual([3, 5, 4]);
    expect(parseValues(null)).toEqual([]);
  });

  it('names the trend', () => {
    expect(trendOf([3, 5, 4, 8, 6])).toBe('rising');
    expect(trendOf([8, 6, 5, 2])).toBe('falling');
    expect(trendOf([4, 9, 1, 4])).toBe('flat');
    expect(trendOf([5, 5, 5])).toBe('flat');
    expect(trendOf([5])).toBe('flat');
  });

  it('summarises in words', () => {
    expect(summary([3, 5, 4, 8, 6], 'Tool calls per minute')).toBe(
      'Tool calls per minute: last 6, min 3, max 8, rising'
    );
    expect(summary([], 'Calls')).toBe('Calls: no data');
  });
});

describe('<uk-sparkline>', () => {
  it('draws one point per value, high values near the top', () => {
    const s = render(
      `<uk-sparkline values="3,5,4,8,6" label="Tool calls per minute"></uk-sparkline>`
    );
    const pts = pointsOf(s);
    expect(pts).toHaveLength(5);
    expect(pts[0]?.[0]).toBe(0);
    expect(pts[4]?.[0]).toBe(100);
    const ys = pts.map(p => p[1]);
    expect(ys.indexOf(Math.min(...ys))).toBe(3);
    expect(ys.indexOf(Math.max(...ys))).toBe(0);
  });

  it('labels the svg as an image with the summary', () => {
    const s = render(
      `<uk-sparkline values="3,5,4,8,6" label="Tool calls per minute"></uk-sparkline>`
    );
    const svg = s.querySelector('svg') as SVGElement;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe(
      'Tool calls per minute: last 6, min 3, max 8, rising'
    );
  });

  it('adds area, last dot and extremes on request', () => {
    const plain = render(`<uk-sparkline values="1,3,2"></uk-sparkline>`);
    expect(plain.querySelector('.uk-sparkline__area')).toBeNull();
    expect(plain.querySelector('.uk-sparkline__dot')).toBeNull();
    const rich = render(
      `<uk-sparkline values="1,3,2" area dot extremes tone="working"></uk-sparkline>`
    );
    expect(rich.querySelector('.uk-sparkline__area')).not.toBeNull();
    const kinds = [...rich.querySelectorAll('.uk-sparkline__dot')].map(d =>
      d.getAttribute('data-kind')
    );
    expect(kinds).toEqual(['min', 'max', 'last']);
    expect((rich as HTMLElement).dataset.tone).toBe('working');
  });

  it('re-renders when values change', () => {
    const s = render(
      `<uk-sparkline values="1,2,3" label="Load"></uk-sparkline>`
    ) as Sparkline;
    s.setAttribute('values', '9,5,1,0');
    expect(pointsOf(s)).toHaveLength(4);
    expect(s.querySelector('svg')?.getAttribute('aria-label')).toBe(
      'Load: last 0, min 0, max 9, falling'
    );
    s.values = [2, 2];
    expect(s.querySelector('svg')?.getAttribute('aria-label')).toContain(
      'flat'
    );
  });

  it('draws a flat line for one value and nothing for none', () => {
    const one = render(`<uk-sparkline values="7"></uk-sparkline>`);
    expect(one.querySelector('path.uk-sparkline__line')).not.toBeNull();
    const none = render(`<uk-sparkline values=""></uk-sparkline>`);
    expect(none.querySelector('svg')).toBeNull();
    expect(none.hasAttribute('data-empty')).toBe(true);
  });
});

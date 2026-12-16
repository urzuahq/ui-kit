import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import { money, type SpendMeter } from './spend';

afterEach(() => {
  document.body.replaceChildren();
});

const BREAKDOWN = `[{"name":"Atlas","amount":18.9},{"name":"Birch","amount":9.4},{"name":"Cedar","amount":3.1}]`;

function mount(attrs: string): SpendMeter {
  return render(
    `<uk-spend-meter currency="USD" locale="en-US" ${attrs}></uk-spend-meter>`
  ) as SpendMeter;
}

const text = (m: HTMLElement, sel: string): string | undefined =>
  m.querySelector(sel)?.textContent ?? undefined;

describe('money', () => {
  it('formats with Intl and drops cents on whole budgets', () => {
    expect(money(31.4, 'USD', 'en-US')).toBe('$31.40');
    expect(money(50, 'USD', 'en-US', true)).toBe('$50');
    expect(money(50.5, 'USD', 'en-US', true)).toBe('$50.50');
  });
});

describe('<uk-spend-meter>', () => {
  it('reads "$31.40 of $50 · 63%"', () => {
    const m = mount('budget="50" spent="31.4"');
    expect(text(m, '.uk-spend__figures')).toBe('Today$31.40 of $50 · 63%');
    expect(m.classList.contains('uk-spend')).toBe(true);
    expect(m.dataset.level).toBe('ok');
    expect(m.querySelector('.uk-spend__status')).toBeNull();
    const bar = m.querySelector('.uk-spend__bar') as HTMLElement;
    expect(bar.getAttribute('role')).toBe('meter');
    expect(bar.getAttribute('aria-valuenow')).toBe('31.4');
    expect(bar.getAttribute('aria-valuetext')).toBe('$31.40 of $50');
    expect(bar.style.getPropertyValue('--uk-spend')).toBe('63%');
  });

  it('says it in words when close to the budget', () => {
    const near = mount('budget="50" spent="36"');
    expect(near.dataset.level).toBe('warn');
    expect(text(near, '.uk-spend__status')).toBe('getting close');
    const high = mount('budget="50" spent="46"');
    expect(high.dataset.level).toBe('high');
    expect(text(high, '.uk-spend__status')).toBe('near limit');
  });

  it('states the overage when over budget', () => {
    const m = mount('budget="50" spent="54.1"');
    expect(m.dataset.level).toBe('over');
    expect(text(m, '.uk-spend__status')).toBe('Over budget by $4.10');
    expect(text(m, '.uk-spend__pct')).toBe('108%');
    const bar = m.querySelector('.uk-spend__bar') as HTMLElement;
    expect(bar.style.getPropertyValue('--uk-spend')).toBe('100%');
    expect(bar.getAttribute('aria-valuenow')).toBe('50');
  });

  it('labels every series in a legend', () => {
    const m = mount(`budget="50" breakdown='${BREAKDOWN}'`);
    expect(text(m, '.uk-spend__amount')).toBe('$31.40');
    const items = [...m.querySelectorAll('.uk-spend__item')];
    expect(
      items.map(i => i.querySelector('.uk-spend__name')?.textContent)
    ).toEqual(['Atlas', 'Birch', 'Cedar']);
    expect(
      items.map(i => i.querySelector('.uk-spend__share')?.textContent)
    ).toEqual(['$18.90 · 60%', '$9.40 · 30%', '$3.10 · 10%']);
    const segs = [...m.querySelectorAll<HTMLElement>('.uk-spend__seg')];
    expect(segs.map(s => s.dataset.series)).toEqual(['1', '2', '3']);
    expect(segs[0]?.style.getPropertyValue('--uk-share')).toBe('18.9');
    expect(
      m.querySelector('.uk-spend__stack')?.getAttribute('aria-label')
    ).toContain('Atlas $18.90');
  });

  it('works without a budget', () => {
    const m = mount(`breakdown='${BREAKDOWN}'`);
    expect(m.querySelector('.uk-spend__bar')).toBeNull();
    expect(text(m, '.uk-spend__figures')).toBe('Today$31.40');
  });

  it('keeps a trend slot child through re-renders', () => {
    const m = render(
      `<uk-spend-meter budget="50" spent="10" currency="USD" locale="en-US"><div class="uk-spend__trend"><span id="t">trend</span></div></uk-spend-meter>`
    ) as SpendMeter;
    const trend = m.querySelector('.uk-spend__trend');
    m.setAttribute('spent', '20');
    expect(m.querySelector('.uk-spend__trend')).toBe(trend);
    expect(m.querySelector('#t')?.textContent).toBe('trend');
    expect(text(m, '.uk-spend__amount')).toBe('$20.00');
  });

  it('re-renders when spent changes', () => {
    const m = mount('budget="50" spent="10"');
    m.setAttribute('spent', '60');
    expect(text(m, '.uk-spend__status')).toBe('Over budget by $10.00');
  });
});

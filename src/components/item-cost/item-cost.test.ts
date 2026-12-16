import './item-cost';

import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import { formatCost, type ItemCost } from './item-cost';

afterEach(() => document.body.replaceChildren());

const text = (node: ItemCost, sel: string): string | undefined =>
  node.querySelector(sel)?.textContent ?? undefined;

describe('<uk-item-cost>', () => {
  it('shows a money amount with a spoken label', () => {
    const cost = render(
      '<uk-item-cost amount="0.42" estimate></uk-item-cost>'
    ) as ItemCost;
    expect(cost.classList.contains('uk-cost')).toBe(true);
    expect(text(cost, '.uk-cost__value')).toBe('≈$0.42');
    expect(text(cost, '.uk-sr-only')).toBe('Estimated cost $0.42');
    expect(
      cost.querySelector('.uk-cost__value')?.getAttribute('aria-hidden')
    ).toBe('true');
  });

  it('is plain "Cost" without the estimate marker', () => {
    const cost = render(
      '<uk-item-cost amount="3" currency="EUR" locale="en"></uk-item-cost>'
    ) as ItemCost;
    expect(text(cost, '.uk-cost__marker')).toBeUndefined();
    expect(text(cost, '.uk-sr-only')).toBe('Cost €3.00');
  });

  it('counts tokens', () => {
    const cost = render(
      '<uk-item-cost amount="12400" unit="tokens" locale="en" estimate></uk-item-cost>'
    ) as ItemCost;
    expect(text(cost, '.uk-cost__value')).toBe('≈12.4K tokens');
    expect(text(cost, '.uk-sr-only')).toBe('Estimated cost 12,400 tokens');
  });

  it('says so when the cost is unknown and updates on change', () => {
    const cost = render('<uk-item-cost></uk-item-cost>') as ItemCost;
    expect(cost.textContent).toContain('No estimate');
    expect(text(cost, '.uk-sr-only')).toBe('Cost unknown');
    cost.setAttribute('amount', '1');
    expect(cost.hasAttribute('data-unknown')).toBe(false);
    expect(text(cost, '.uk-cost__value')).toBe('$1.00');
  });

  it('does not round tiny amounts to zero', () => {
    expect(formatCost(0.003, 'USD', null, 'en')).toEqual({
      short: '<$0.01',
      full: 'less than $0.01',
    });
  });
});

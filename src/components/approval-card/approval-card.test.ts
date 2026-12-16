import './approval-card';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { ApprovalCard } from './approval-card';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 16, 14, 2));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(): ApprovalCard {
  render(`
    <uk-approval-card data-kind="permission">
      <header class="uk-approval__head"><span class="uk-approval__kind">Permission</span></header>
      <div class="uk-approval__actions">
        <button data-decision="deny">Deny</button>
        <button data-decision="allow-once">Allow once</button>
        <button data-decision="bypass">Bypass</button>
      </div>
    </uk-approval-card>`);
  return document.querySelector('uk-approval-card') as ApprovalCard;
}

const press = (el: Element, init: KeyboardEventInit): void => {
  el.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  );
};

describe('<uk-approval-card>', () => {
  it('ignores input while locked', () => {
    const card = mount();
    expect(card.locked).toBe(true);
    press(card, { key: 'Enter', code: 'Enter' });
    expect(card.hasAttribute('data-decided')).toBe(false);
    vi.advanceTimersByTime(500);
    expect(card.locked).toBe(false);
  });

  it('decides by key and collapses with who and when', () => {
    const card = mount();
    const seen: string[] = [];
    card.addEventListener('uk-decision', e =>
      seen.push((e as CustomEvent).detail.decision)
    );
    vi.advanceTimersByTime(500);
    press(card, { key: 'Enter', code: 'Enter' });
    expect(seen).toEqual(['allow-once']);
    expect(card.dataset.decided).toBe('allow-once');
    expect(card.textContent).toContain(
      'Submitted · Allowed once by you, 14:02'
    );
  });

  it('only offers decisions that have a button', () => {
    const card = mount();
    vi.advanceTimersByTime(500);
    expect(card.decide('always-allow')).toBe(false);
    press(card, { key: 'Enter', code: 'Enter', ctrlKey: true });
    expect(card.hasAttribute('data-decided')).toBe(false);
  });

  it('decides once', () => {
    const card = mount();
    vi.advanceTimersByTime(500);
    expect(card.decide('deny')).toBe(true);
    expect(card.decide('bypass')).toBe(false);
    expect(card.dataset.decided).toBe('deny');
  });

  it('lets a listener cancel the decision', () => {
    const card = mount();
    vi.advanceTimersByTime(500);
    card.addEventListener('uk-decision', e => e.preventDefault());
    expect(card.decide('deny')).toBe(false);
    expect(card.hasAttribute('data-decided')).toBe(false);
  });
});

import './tooltip';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  document.body.replaceChildren();
  vi.useRealTimers();
});

function over(node: Element): void {
  node.dispatchEvent(new Event('pointerover', { bubbles: true }));
}

function out(node: Element): void {
  node.dispatchEvent(new Event('pointerout', { bubbles: true }));
}

describe('[data-tooltip]', () => {
  it('shows after 500ms of hover with role and describedby', () => {
    const btn = render(
      '<button data-tooltip="Pause billing-worker">Pause</button>'
    );
    over(btn);
    vi.advanceTimersByTime(499);
    expect(document.querySelector('[role="tooltip"]:not([hidden])')).toBeNull();
    vi.advanceTimersByTime(1);
    const tip = document.querySelector('[role="tooltip"]') as HTMLElement;
    expect(tip.hidden).toBe(false);
    expect(tip.textContent).toBe('Pause billing-worker');
    expect(btn.getAttribute('aria-describedby')).toBe(tip.id);
  });

  it('shows at once on focus and hides on blur', () => {
    const btn = render('<button data-tooltip="Archive">A</button>');
    btn.dispatchEvent(new Event('focusin', { bubbles: true }));
    const tip = document.querySelector('[role="tooltip"]') as HTMLElement;
    expect(tip.hidden).toBe(false);
    btn.dispatchEvent(new Event('focusout', { bubbles: true }));
    expect(tip.hidden).toBe(true);
    expect(btn.hasAttribute('aria-describedby')).toBe(false);
  });

  it('hides on Esc and on leave, and cancels a pending show', () => {
    const btn = render('<button data-tooltip="Archive">A</button>');
    btn.dispatchEvent(new Event('focusin', { bubbles: true }));
    const tip = document.querySelector('[role="tooltip"]') as HTMLElement;
    const esc = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    btn.dispatchEvent(esc);
    expect(tip.hidden).toBe(true);
    expect(esc.defaultPrevented).toBe(true);

    over(btn);
    vi.advanceTimersByTime(200);
    out(btn);
    vi.advanceTimersByTime(600);
    expect(tip.hidden).toBe(true);
  });
});

describe('<uk-tooltip>', () => {
  it('wires describedby up front and shows its own content', () => {
    const root = render(`<div>
      <button id="b1">Merge</button>
      <uk-tooltip for="b1" hidden>Merge PR #482</uk-tooltip>
    </div>`);
    const btn = root.querySelector('#b1') as HTMLElement;
    const tip = root.querySelector('uk-tooltip') as HTMLElement;
    expect(tip.getAttribute('role')).toBe('tooltip');
    expect(btn.getAttribute('aria-describedby')).toBe(tip.id);
    expect(tip.hidden).toBe(true);
    over(btn);
    vi.advanceTimersByTime(500);
    expect(tip.hidden).toBe(false);
    out(btn);
    expect(tip.hidden).toBe(true);
    expect(btn.getAttribute('aria-describedby')).toBe(tip.id);
  });
});

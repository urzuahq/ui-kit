import './input';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { UkTextarea } from './input';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(attrs = '', area = 'maxlength="100"'): UkTextarea {
  return render(
    `<uk-textarea ${attrs}><textarea class="uk-textarea" rows="2" ${area}></textarea></uk-textarea>`
  ) as UkTextarea;
}

function type(t: UkTextarea, value: string): HTMLTextAreaElement {
  const area = t.area as HTMLTextAreaElement;
  area.value = value;
  area.dispatchEvent(new Event('input', { bubbles: true }));
  return area;
}

describe('<uk-textarea>', () => {
  it('shows a live character counter', () => {
    const t = mount();
    const count = t.querySelector('.uk-field__count') as HTMLElement;
    expect(count.textContent).toBe('0 / 100');
    type(t, 'hello');
    expect(count.textContent).toBe('5 / 100');
    expect(count.hasAttribute('data-near')).toBe(false);
  });

  it('announces politely only near the limit, after a pause', () => {
    const t = mount();
    const live = t.querySelector('[role="status"]') as HTMLElement;
    expect(live.getAttribute('aria-live')).toBe('polite');
    type(t, 'x'.repeat(50));
    vi.advanceTimersByTime(1000);
    expect(live.textContent).toBe('');
    type(t, 'x'.repeat(95));
    expect(live.textContent).toBe('');
    vi.advanceTimersByTime(1000);
    expect(live.textContent).toBe('5 characters left');
    expect(t.querySelector('.uk-field__count')?.hasAttribute('data-near')).toBe(
      true
    );
    type(t, 'x'.repeat(100));
    vi.advanceTimersByTime(1000);
    expect(live.textContent).toBe('Character limit reached');
    expect(
      t.querySelector('.uk-field__count')?.hasAttribute('data-limit')
    ).toBe(true);
    type(t, 'x');
    expect(live.textContent).toBe('');
  });

  it('adds no counter without maxlength', () => {
    const t = mount('', '');
    expect(t.querySelector('.uk-field__count')).toBeNull();
  });

  it('grows with its content up to max-rows, then scrolls', () => {
    const t = mount('max-rows="4"', '');
    const area = t.area as HTMLTextAreaElement;
    let content = 40;
    Object.defineProperty(area, 'scrollHeight', {
      configurable: true,
      get: () => content,
    });
    area.style.lineHeight = '20px';
    type(t, 'one line');
    expect(area.style.height).toBe('40px');
    expect(area.style.overflowY).toBe('hidden');
    content = 60;
    type(t, 'a\nb\nc');
    expect(area.style.height).toBe('60px');
    content = 200;
    type(t, 'a\nb\nc\nd\ne\nf\ng\nh\ni\nj');
    expect(area.style.height).toBe('80px');
    expect(area.style.overflowY).toBe('auto');
  });
});

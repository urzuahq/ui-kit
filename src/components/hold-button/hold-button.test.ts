import './hold-button';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { HoldButton } from './hold-button';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(): {
  hold: HoldButton;
  button: HTMLButtonElement;
  fired: () => number;
} {
  render(
    `<uk-hold-button><button type="button">Hold to allow</button></uk-hold-button>`
  );
  const hold = document.querySelector('uk-hold-button') as HoldButton;
  let count = 0;
  hold.addEventListener('uk-hold', () => (count += 1));
  return {
    hold,
    button: hold.querySelector('button') as HTMLButtonElement,
    fired: () => count,
  };
}

const pointer = (el: Element, type: string): void => {
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0 }));
};

describe('<uk-hold-button>', () => {
  it('fires after the full hold', () => {
    const { button, fired } = mount();
    pointer(button, 'pointerdown');
    vi.advanceTimersByTime(599);
    expect(fired()).toBe(0);
    vi.advanceTimersByTime(1);
    expect(fired()).toBe(1);
    expect(button.hasAttribute('data-done')).toBe(true);
  });

  it('does nothing when released early', () => {
    const { button, fired } = mount();
    pointer(button, 'pointerdown');
    vi.advanceTimersByTime(400);
    pointer(button, 'pointerup');
    vi.advanceTimersByTime(1000);
    expect(fired()).toBe(0);
    expect(button.style.getPropertyValue('--uk-hold-progress')).toBe('0');
  });

  it('a plain click does nothing', () => {
    const { button, fired } = mount();
    let clicks = 0;
    document.body.addEventListener('click', () => (clicks += 1));
    button.click();
    vi.advanceTimersByTime(1000);
    expect(fired()).toBe(0);
    expect(clicks).toBe(0);
  });

  it('holds from the keyboard and ignores key repeat', () => {
    const { button, fired } = mount();
    button.dispatchEvent(
      new KeyboardEvent('keydown', { key: ' ', bubbles: true })
    );
    vi.advanceTimersByTime(300);
    button.dispatchEvent(
      new KeyboardEvent('keydown', { key: ' ', repeat: true, bubbles: true })
    );
    vi.advanceTimersByTime(300);
    expect(fired()).toBe(1);
  });

  it('honours a custom duration and resets', () => {
    const { hold, button, fired } = mount();
    hold.setAttribute('duration', '1000');
    pointer(button, 'pointerdown');
    vi.advanceTimersByTime(600);
    expect(fired()).toBe(0);
    vi.advanceTimersByTime(400);
    expect(fired()).toBe(1);
    pointer(button, 'pointerdown');
    vi.advanceTimersByTime(2000);
    expect(fired()).toBe(1);
    hold.reset();
    pointer(button, 'pointerdown');
    vi.advanceTimersByTime(1000);
    expect(fired()).toBe(2);
  });

  it('describes the hold for assistive tech', () => {
    const { button } = mount();
    const hint = document.getElementById(
      button.getAttribute('aria-describedby') ?? ''
    );
    expect(hint?.textContent).toBe('Press and hold for 0.6 seconds');
  });
});

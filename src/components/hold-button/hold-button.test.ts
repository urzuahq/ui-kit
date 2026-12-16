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

describe('<uk-hold-button> with data-confirm', () => {
  function mountConfirm(): {
    hold: HoldButton;
    button: HTMLButtonElement;
    holds: () => number;
    confirms: () => number;
  } {
    render(
      `<uk-hold-button><button type="button" class="uk-btn" data-confirm="Hold to allow">Allow</button></uk-hold-button>`
    );
    const hold = document.querySelector('uk-hold-button') as HoldButton;
    let holds = 0;
    let confirms = 0;
    hold.addEventListener('uk-hold', () => (holds += 1));
    document.addEventListener('uk-confirm', () => (confirms += 1));
    return {
      hold,
      button: hold.querySelector('button') as HTMLButtonElement,
      holds: () => holds,
      confirms: () => confirms,
    };
  }

  it('arms on the first press and decides only on a full hold after', () => {
    const { button, holds, confirms } = mountConfirm();
    pointer(button, 'pointerdown');
    vi.advanceTimersByTime(2000);
    expect(button.dataset.state).toBe('armed');
    expect(button.textContent).toContain('Hold to allow');
    expect(button.querySelector('.uk-hold__ring')).not.toBeNull();
    expect(holds()).toBe(0);
    pointer(button, 'pointerup');
    pointer(button, 'pointerdown');
    vi.advanceTimersByTime(599);
    expect(holds()).toBe(0);
    vi.advanceTimersByTime(1);
    expect(holds()).toBe(1);
    expect(confirms()).toBe(1);
    expect(button.dataset.state).toBeUndefined();
    expect(button.textContent).toContain('Allow');
  });

  it('never confirms from clicks', () => {
    const { button, holds, confirms } = mountConfirm();
    button.click();
    button.click();
    expect(button.dataset.state).toBeUndefined();
    expect(holds()).toBe(0);
    expect(confirms()).toBe(0);
  });

  it('arms from the keyboard and disarms on Esc, blur and timeout', () => {
    const { button } = mountConfirm();
    const key = (type: string): void => {
      button.dispatchEvent(
        new KeyboardEvent(type, { key: ' ', bubbles: true })
      );
    };
    key('keydown');
    key('keyup');
    expect(button.dataset.state).toBe('armed');
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    );
    expect(button.dataset.state).toBeUndefined();
    key('keydown');
    key('keyup');
    button.dispatchEvent(new FocusEvent('blur'));
    expect(button.dataset.state).toBeUndefined();
    key('keydown');
    key('keyup');
    vi.advanceTimersByTime(4100);
    expect(button.dataset.state).toBeUndefined();
    expect(button.textContent).toContain('Allow');
  });

  it('needs arming again after reset', () => {
    const { hold, button, holds } = mountConfirm();
    pointer(button, 'pointerdown');
    pointer(button, 'pointerup');
    pointer(button, 'pointerdown');
    vi.advanceTimersByTime(600);
    expect(holds()).toBe(1);
    hold.reset();
    pointer(button, 'pointerdown');
    vi.advanceTimersByTime(2000);
    expect(holds()).toBe(1);
    expect(button.dataset.state).toBe('armed');
  });
});

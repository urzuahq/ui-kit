import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import { usageLevel } from './usage-meter';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 16, 14, 0));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('usageLevel', () => {
  it('bands at 70% and 90%', () => {
    expect(usageLevel(0.06)).toBe('ok');
    expect(usageLevel(0.7)).toBe('warn');
    expect(usageLevel(0.95)).toBe('high');
  });
});

describe('<uk-usage-meter>', () => {
  it('renders each window with percent and reset', () => {
    const meter = render(
      `<uk-usage-meter windows='[{"name":"5h","used":0.06,"resets":"+13380"},{"name":"7d","used":0.37,"resets":"+504000"}]'></uk-usage-meter>`
    );
    const text = [...meter.querySelectorAll('.uk-usage__window')].map(
      w => w.textContent
    );
    expect(text).toEqual(['5h6%3h43m', '7d37%5d20h']);
    expect(meter.querySelector('.uk-usage__more')?.textContent).toBe('+1');
    expect(meter.getAttribute('role')).toBe('group');
  });

  it('labels high usage in words, not colour alone', () => {
    const meter = render(
      `<uk-usage-meter windows='[{"name":"5h","used":0.93}]'></uk-usage-meter>`
    );
    const win = meter.querySelector('.uk-usage__window') as HTMLElement;
    expect(win.dataset.level).toBe('high');
    expect(win.querySelector('.uk-usage__level')?.textContent).toBe(
      'near limit'
    );
    expect(meter.querySelector('.uk-usage__more')).toBeNull();
  });

  it('counts the reset down', () => {
    const meter = render(
      `<uk-usage-meter windows='[{"name":"5h","used":0.1,"resets":"+120"}]'></uk-usage-meter>`
    );
    vi.advanceTimersByTime(61_000);
    expect(meter.querySelector('.uk-usage__reset')?.textContent).toBe('59s');
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import { lastSeenText, machineLevel } from './machine';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 16, 14, 0));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('machineLevel', () => {
  it('bands at 70% and 90%', () => {
    expect(machineLevel(40)).toBe('ok');
    expect(machineLevel(70)).toBe('warn');
    expect(machineLevel(89)).toBe('warn');
    expect(machineLevel(90)).toBe('high');
  });
});

describe('lastSeenText', () => {
  it('reads just now, then an age', () => {
    expect(lastSeenText(2000)).toBe('just now');
    expect(lastSeenText(240_000)).toBe('4m ago');
  });
});

describe('<uk-machine>', () => {
  const HTML = `<uk-machine name="build-02" status="degraded" since="-240" cpu="93" memory="72" disk="40" sessions="3"></uk-machine>`;

  it('renders status, last seen, meters and sessions', () => {
    const m = render(HTML);
    expect(m.classList.contains('uk-machine-card')).toBe(true);
    expect(m.dataset.status).toBe('degraded');
    expect(m.querySelector('.uk-machine-card__name')?.textContent).toBe(
      'build-02'
    );
    expect(m.querySelector('.uk-machine-card__status')?.textContent).toBe(
      'Degraded'
    );
    expect(m.querySelector('.uk-machine-card__seen')?.textContent).toBe(
      'Last seen 4m ago'
    );
    expect(m.querySelector('.uk-machine-card__sessions')?.textContent).toBe(
      '3 running sessions'
    );
  });

  it('names the level in words for each meter', () => {
    const m = render(HTML);
    const rows = [
      ...m.querySelectorAll<HTMLElement>('.uk-machine-card__meter'),
    ];
    expect(rows.map(r => r.dataset.level)).toEqual(['high', 'warn', 'ok']);
    expect(
      rows.map(r => r.querySelector('.uk-machine-card__pct')?.textContent)
    ).toEqual(['93%', '72%', '40%']);
    expect(
      rows.map(
        r => r.querySelector('.uk-machine-card__level')?.textContent ?? ''
      )
    ).toEqual(['near limit', 'getting close', '']);
  });

  it('keeps last seen ticking', () => {
    const m = render(HTML);
    vi.advanceTimersByTime(120_000);
    expect(m.querySelector('.uk-machine-card__ago')?.textContent).toBe(
      '6m ago'
    );
  });

  it('stops ticking when removed', () => {
    const m = render(HTML);
    m.remove();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('handles offline and a single session', () => {
    const m = render(
      `<uk-machine name="mac-mini" status="offline" since="-7200" sessions="1"></uk-machine>`
    );
    expect(m.querySelector('.uk-machine-card__status')?.textContent).toBe(
      'Offline'
    );
    expect(m.querySelector('.uk-machine-card__ago')?.textContent).toBe(
      '2h ago'
    );
    expect(m.querySelector('.uk-machine-card__meters')).toBeNull();
    expect(m.querySelector('.uk-machine-card__sessions')?.textContent).toBe(
      '1 running session'
    );
  });

  it('ticks server-rendered markup from the since attribute', () => {
    const m = render(
      `<uk-machine since="-60"><p class="uk-machine-card__seen">Last seen <span class="uk-machine-card__ago">1m ago</span></p></uk-machine>`
    );
    vi.advanceTimersByTime(60_000);
    expect(m.querySelector('.uk-machine-card__ago')?.textContent).toBe(
      '2m ago'
    );
  });
});

import './log';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { Log } from './log';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function mount(attrs = ''): Log {
  return render(`<uk-log ${attrs}></uk-log>`) as unknown as Log;
}

function lines(log: Log): HTMLElement[] {
  return [...log.querySelectorAll<HTMLElement>('.uk-log__line')];
}

function layout(scroller: HTMLElement, top: number): void {
  Object.defineProperty(scroller, 'scrollHeight', {
    configurable: true,
    get: () => 1000,
  });
  Object.defineProperty(scroller, 'clientHeight', {
    configurable: true,
    get: () => 200,
  });
  scroller.scrollTop = top;
}

describe('<uk-log>', () => {
  it('builds a toolbar and a log region', () => {
    const log = mount();
    expect(log.classList.contains('uk-log')).toBe(true);
    expect(log.scroller.getAttribute('role')).toBe('log');
    expect(log.scroller.getAttribute('aria-live')).toBe('off');
    expect(log.querySelector('.uk-log__status')?.textContent).toBe('Following');
  });

  it('paints queued lines together on the next frame', () => {
    let frame: FrameRequestCallback = () => undefined;
    const raf = vi.fn((cb: FrameRequestCallback) => {
      frame = cb;
      return 1;
    });
    vi.stubGlobal('requestAnimationFrame', raf);
    const log = mount();
    log.write('one\ntwo');
    log.write([{ text: 'three', level: 'warn', time: '14:02:11' }]);
    expect(lines(log)).toHaveLength(0);
    frame(0);
    expect(lines(log)).toHaveLength(3);
    const warn = lines(log)[2] as HTMLElement;
    expect(warn.dataset.level).toBe('warn');
    expect(warn.querySelector('.uk-log__level')?.textContent).toBe('WARN');
    expect(warn.querySelector('.uk-log__time')?.textContent).toBe('14:02:11');
  });

  it('schedules a single frame for many appends', () => {
    const raf = vi.fn(() => 7);
    vi.stubGlobal('requestAnimationFrame', raf);
    const log = mount();
    for (let i = 0; i < 50; i += 1) log.write(`line ${i}`);
    expect(raf).toHaveBeenCalledTimes(1);
    expect(lines(log)).toHaveLength(0);
    log.flush();
    expect(lines(log)).toHaveLength(50);
  });

  it('drops the oldest lines past max-lines and keeps numbering', () => {
    const log = mount('max-lines="3"');
    log.write(['a', 'b', 'c', 'd', 'e']);
    log.flush();
    expect(
      lines(log).map(l => l.querySelector('.uk-log__text')?.textContent)
    ).toEqual(['c', 'd', 'e']);
    expect(lines(log).map(l => l.dataset.n)).toEqual(['3', '4', '5']);
    expect(log.size).toBe(3);
  });

  it('filters by substring and highlights the match', () => {
    const log = mount();
    log.write(['compile ok', 'test failed', 'Test passed']);
    log.flush();
    const input = log.querySelector('.uk-log__filter') as HTMLInputElement;
    input.value = 'test';
    input.dispatchEvent(new Event('input'));
    const visible = lines(log).filter(l => !l.hidden);
    expect(visible).toHaveLength(2);
    expect(visible[0]?.querySelector('mark')?.textContent).toBe('test');
    expect(visible[1]?.querySelector('mark')?.textContent).toBe('Test');
    expect(log.querySelector('.uk-log__count')?.textContent).toBe(
      '2 of 3 lines'
    );
    input.value = '';
    input.dispatchEvent(new Event('input'));
    expect(lines(log).every(l => !l.hidden)).toBe(true);
    expect(log.querySelector('mark')).toBeNull();
  });

  it('highlights matches on lines appended after the filter is set', () => {
    const log = mount();
    const input = log.querySelector('.uk-log__filter') as HTMLInputElement;
    input.value = 'err';
    input.dispatchEvent(new Event('input'));
    log.write(['an error', 'fine']);
    log.flush();
    expect(lines(log).map(l => l.hidden)).toEqual([false, true]);
    expect(lines(log)[0]?.querySelector('mark')?.textContent).toBe('err');
  });

  it('filters by level and above', () => {
    const log = mount();
    log.write([
      { text: 'd', level: 'debug' },
      { text: 'i', level: 'info' },
      { text: 'w', level: 'warn' },
      { text: 'e', level: 'error' },
    ]);
    log.flush();
    const select = log.querySelector('.uk-log__levels') as HTMLSelectElement;
    select.value = 'warn';
    select.dispatchEvent(new Event('change'));
    expect(lines(log).map(l => !l.hidden)).toEqual([false, false, true, true]);
    select.value = 'all';
    select.dispatchEvent(new Event('change'));
    expect(lines(log).every(l => !l.hidden)).toBe(true);
  });

  it('pauses following when scrolled up and resumes at the bottom', () => {
    const log = mount();
    const status = log.querySelector('.uk-log__status') as HTMLElement;
    layout(log.scroller, 100);
    log.scroller.dispatchEvent(new Event('scroll'));
    expect(log.follow).toBe(false);
    expect(status.textContent).toBe('Paused');
    log.write('x');
    log.flush();
    expect(log.scroller.scrollTop).toBe(100);
    log.scroller.scrollTop = 800;
    log.scroller.dispatchEvent(new Event('scroll'));
    expect(log.follow).toBe(true);
    expect(status.textContent).toBe('Following');
  });

  it('jumps to the tail when the follow toggle turns on', () => {
    const log = mount();
    layout(log.scroller, 100);
    log.scroller.dispatchEvent(new Event('scroll'));
    (log.querySelector('.uk-log__follow') as HTMLElement).click();
    expect(log.follow).toBe(true);
    expect(log.scroller.scrollTop).toBe(1000);
  });

  it('toggles wrap', () => {
    const log = mount();
    (log.querySelector('.uk-log__wrap') as HTMLElement).click();
    expect(log.hasAttribute('data-wrap')).toBe(true);
    (log.querySelector('.uk-log__wrap') as HTMLElement).click();
    expect(log.hasAttribute('data-wrap')).toBe(false);
  });

  it('copies the shown lines', () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const log = mount();
    log.write([
      { text: 'boot', level: 'info', time: '14:00:00' },
      { text: 'oops', level: 'error' },
    ]);
    log.flush();
    (log.querySelector('.uk-log__copy') as HTMLElement).click();
    expect(writeText).toHaveBeenCalledWith('14:00:00 INFO boot\nERROR oops');
    expect(log.querySelector('.uk-log__copy')?.textContent).toBe('Copied');
    vi.advanceTimersByTime(2000);
    expect(log.querySelector('.uk-log__copy')?.textContent).toBe('Copy all');
  });

  it('adopts server-rendered lines', () => {
    const log = render(`<uk-log><div class="uk-log__lines">
      <div class="uk-log__line" data-level="error"><span class="uk-log__no">1</span><time class="uk-log__time"></time><span class="uk-log__level">ERROR</span><span class="uk-log__text">boom</span></div>
    </div></uk-log>`) as unknown as Log;
    expect(log.size).toBe(1);
    log.write('next');
    log.flush();
    expect(lines(log)[1]?.dataset.n).toBe('2');
  });
});

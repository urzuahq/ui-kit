import './session-list';
import '../count-header/count-header';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { SessionList } from './session-list';

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function row(id: string, state: string, since: number, extra = ''): string {
  return `<article class="uk-session" data-id="${id}" data-state="${state}" data-since="-${since}" ${extra}>
    <uk-status-glyph class="uk-session__glyph" decorative></uk-status-glyph>
    <span class="uk-session__title">${id}</span>
    <span class="uk-session__summary">summary ${id}</span>
    <uk-state-label class="uk-session__state"></uk-state-label>
  </article>`;
}

function mount(): SessionList {
  render(`
    <uk-count-header for="list"></uk-count-header>
    <uk-session-list id="list">
      ${row('work', 'working', 10)}
      ${row('young', 'needs-answer', 60)}
      ${row('old', 'needs-approval', 600)}
      ${row('done', 'done', 900)}
      ${row(
        'ask',
        'needs-answer',
        30,
        `><div class="uk-peek" hidden>
        <ol class="uk-options">
          <li><button class="uk-option"><span class="uk-option__num"></span><span class="uk-option__body"><span class="uk-option__label">Yes</span></span></button></li>
          <li><button class="uk-option"><span class="uk-option__num"></span><span class="uk-option__body"><span class="uk-option__label">No</span></span></button></li>
        </ol>
        <textarea class="uk-reply"></textarea>
      </div`
      )}
    </uk-session-list>`);
  return document.querySelector('uk-session-list') as SessionList;
}

function key(target: EventTarget, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function order(list: SessionList): string[] {
  return list.visibleRows().map(r => r.dataset.id ?? '');
}

describe('<uk-session-list>', () => {
  it('sorts into sections with the oldest waiting first', () => {
    const list = mount();
    const sections = [...list.querySelectorAll<HTMLElement>('.uk-section')].map(
      s => s.dataset.section
    );
    expect(sections).toEqual(['needs', 'working', 'completed']);
    expect(order(list)).toEqual(['old', 'young', 'ask', 'work', 'done']);
  });

  it('keeps row labels in step with data-state', () => {
    const list = mount();
    const label = list.querySelector('[data-id="work"] .uk-session__state');
    expect(label?.getAttribute('state')).toBe('working');
    expect(label?.textContent).toContain('Working');
  });

  it('publishes counts to the count header', () => {
    mount();
    const header = document.querySelector('uk-count-header');
    expect(header?.textContent).toContain('3need you');
    expect(header?.textContent).toContain('1working');
  });

  it('filters by section from the count header', () => {
    const list = mount();
    (document.querySelector('[data-filter="working"]') as HTMLElement).click();
    expect(list.getAttribute('filter')).toBe('working');
    expect(order(list)).toEqual(['work']);
  });

  it('moves with j/k and arrows', () => {
    const list = mount();
    expect(list.selected).toBe('old');
    key(list, { key: 'j', code: 'KeyJ' });
    expect(list.selected).toBe('young');
    key(list, { key: 'ArrowDown', code: 'ArrowDown' });
    expect(list.selected).toBe('ask');
    key(list, { key: 'k', code: 'KeyK' });
    expect(list.selected).toBe('young');
  });

  it('opens a peek with space, picks with digits and sends after the undo window', () => {
    const list = mount();
    const answers: string[] = [];
    list.addEventListener('uk-answer', e =>
      answers.push((e as CustomEvent).detail.answer)
    );
    list.select('ask');
    key(list, { key: ' ', code: 'Space' });
    const peek = list.querySelector('[data-id="ask"] .uk-peek') as HTMLElement;
    expect(peek.hidden).toBe(false);
    key(list, { key: '2', code: 'Digit2' });
    expect((peek.querySelector('textarea') as HTMLTextAreaElement).value).toBe(
      'No'
    );
    key(list, { key: 'Enter', code: 'Enter' });
    expect(peek.hidden).toBe(true);
    expect(answers).toEqual([]);
    vi.advanceTimersByTime(2000);
    expect(answers).toEqual(['No']);
  });

  it('carries an open peek to the next row', () => {
    const list = mount();
    list.select('young');
    key(list, { key: ' ', code: 'Space' });
    key(list, { key: 'j', code: 'KeyJ' });
    expect(list.selected).toBe('ask');
    expect(
      (list.querySelector('[data-id="ask"] .uk-peek') as HTMLElement).hidden
    ).toBe(false);
    expect(
      (list.querySelector('[data-id="young"] .uk-peek') as HTMLElement).hidden
    ).toBe(true);
  });

  it('layers Esc: undo first, then close peek, then clear selection', () => {
    const list = mount();
    list.select('ask');
    key(list, { key: ' ', code: 'Space' });
    key(list, { key: '1', code: 'Digit1' });
    key(list, { key: 'Enter', code: 'Enter' });
    const undo = list.querySelector('uk-undo-bar') as HTMLElement;
    expect(undo.hidden).toBe(false);
    key(list, { key: 'Escape', code: 'Escape' });
    expect(undo.hidden).toBe(true);
    const peek = list.querySelector('[data-id="ask"] .uk-peek') as HTMLElement;
    expect(peek.hidden).toBe(false);
    key(list, { key: 'Escape', code: 'Escape' });
    expect(peek.hidden).toBe(true);
    key(list, { key: 'Escape', code: 'Escape' });
    expect(list.selected).toBeNull();
  });

  it('clears with e, and Esc brings the row back', () => {
    const list = mount();
    const cleared: string[] = [];
    list.addEventListener('uk-clear', e =>
      cleared.push((e as CustomEvent).detail.id)
    );
    key(list, { key: 'e', code: 'KeyE' });
    expect(cleared).toEqual(['old']);
    expect(order(list)).not.toContain('old');
    key(list, { key: 'Escape', code: 'Escape' });
    expect(order(list)).toContain('old');
  });

  it('removes only on a double backspace', () => {
    const list = mount();
    const removed: string[] = [];
    list.addEventListener('uk-remove', e =>
      removed.push((e as CustomEvent).detail.id)
    );
    key(list, { key: 'Backspace', code: 'Backspace' });
    expect(removed).toEqual([]);
    key(list, { key: 'Backspace', code: 'Backspace' });
    expect(removed).toEqual(['old']);
    vi.advanceTimersByTime(2000);
    expect(list.querySelector('[data-id="old"]')).toBeNull();
  });

  it('ignores single-letter keys while typing in the reply', () => {
    const list = mount();
    list.select('ask');
    key(list, { key: ' ', code: 'Space' });
    const textarea = list.querySelector(
      '[data-id="ask"] textarea'
    ) as HTMLTextAreaElement;
    key(textarea, { key: 'j', code: 'KeyJ' });
    expect(list.selected).toBe('ask');
  });

  it('jumps to row N with the modifier and digit', () => {
    const list = mount();
    key(list, { key: '3', code: 'Digit3', ctrlKey: true });
    expect(list.selected).toBe('ask');
  });

  it('jumps to the latest needs-you', () => {
    const list = mount();
    list.select('done');
    key(list, { key: 'U', code: 'KeyU', ctrlKey: true, shiftKey: true });
    expect(list.selected).toBe('ask');
  });

  it('holds the order still right after a key press, then regroups', async () => {
    const list = mount();
    key(list, { key: 'j', code: 'KeyJ' });
    (list.querySelector('[data-id="work"]') as HTMLElement).setAttribute(
      'data-state',
      'failed'
    );
    await Promise.resolve();
    vi.advanceTimersByTime(100);
    expect(order(list)[0]).toBe('old');
    vi.advanceTimersByTime(2000);
    expect(
      list
        .querySelector('[data-id="work"]')
        ?.closest('.uk-section')
        ?.getAttribute('data-section')
    ).toBe('needs');
  });
});

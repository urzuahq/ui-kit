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

describe('<uk-session-list> with real-world content', () => {
  const flush = async (ms = 2000): Promise<void> => {
    await Promise.resolve();
    vi.advanceTimersByTime(ms);
    await Promise.resolve();
  };
  const sectionOf = (list: SessionList, id: string): string | undefined =>
    list
      .querySelector<HTMLElement>(`[data-id="${id}"]`)
      ?.closest<HTMLElement>('.uk-section')?.dataset.section;

  it('brings back the only row of a section on undo', async () => {
    render(
      `<uk-session-list>${row('a', 'working', 10)}${row('b', 'needs-answer', 20)}</uk-session-list>`
    );
    const list = document.querySelector('uk-session-list') as SessionList;
    list.select('b');
    key(list.querySelector('[data-id="b"]')!, { key: 'e', code: 'KeyE' });
    await flush(1600);
    const b = list.querySelector<HTMLElement>('[data-id="b"]');
    expect(b?.isConnected).toBe(true);
    expect(b?.closest<HTMLElement>('.uk-section')?.hidden).toBe(true);
    key(list, { key: 'Escape', code: 'Escape' });
    await flush();
    expect(order(list)).toEqual(['b', 'a']);
    expect(sectionOf(list, 'b')).toBe('needs');
  });

  it('keeps focus on a row that changes section under it', async () => {
    render(
      `<uk-session-list>${row('a', 'working', 10)}${row('b', 'needs-answer', 20)}</uk-session-list>`
    );
    const list = document.querySelector('uk-session-list') as SessionList;
    list.select('a');
    const a = list.querySelector<HTMLElement>('[data-id="a"]')!;
    a.dataset.state = 'needs-approval';
    await flush();
    expect(sectionOf(list, 'a')).toBe('needs');
    expect(document.activeElement).toBe(a);
  });

  it('waits until a reply is finished before moving rows', async () => {
    const list = mount();
    list.select('ask');
    key(list, { key: ' ', code: 'Space' });
    const reply = list.querySelector<HTMLTextAreaElement>('textarea.uk-reply')!;
    reply.focus();
    reply.value = 'Half a thought';
    reply.setSelectionRange(4, 4);
    list.querySelector<HTMLElement>('[data-id="work"]')!.dataset.state =
      'failed';
    await flush(5000);
    expect(sectionOf(list, 'work')).toBe('working');
    expect(document.activeElement).toBe(reply);
    reply.blur();
    reply.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    await flush();
    expect(sectionOf(list, 'work')).toBe('needs');
    expect(reply.value).toBe('Half a thought');
  });

  it('says so when there is nothing to show', async () => {
    render('<uk-session-list></uk-session-list>');
    const list = document.querySelector('uk-session-list') as SessionList;
    const empty = list.querySelector<HTMLElement>('.uk-session-list__empty')!;
    expect(empty.hidden).toBe(false);
    expect(empty.textContent).toBe('No sessions');
    expect(empty.getAttribute('role')).toBe('status');
    list.append(render(row('a', 'working', 10)) as HTMLElement);
    await flush();
    expect(empty.hidden).toBe(true);
    list.setAttribute('filter', 'review');
    expect(empty.hidden).toBe(false);
    expect(empty.textContent).toBe('Nothing in Ready for review');
    list.removeAttribute('filter');
    expect(empty.hidden).toBe(true);
  });

  it('keeps empty-state text from the page', () => {
    render(
      '<uk-session-list><p class="uk-session-list__empty">Start a session with N</p></uk-session-list>'
    );
    const empty = document.querySelector<HTMLElement>(
      '.uk-session-list__empty'
    )!;
    expect(empty.hidden).toBe(false);
    document.querySelector('uk-session-list')!.setAttribute('filter', 'needs');
    expect(empty.textContent).toBe('Start a session with N');
  });

  it('handles hundreds of rows', () => {
    const states = ['working', 'needs-answer', 'done', 'ready', 'failed'];
    render(
      `<uk-session-list>${Array.from({ length: 300 }, (_, i) =>
        row(`s${i}`, states[i % states.length]!, i + 1)
      ).join('')}</uk-session-list>`
    );
    const list = document.querySelector('uk-session-list') as SessionList;
    expect(list.counts.total).toBe(300);
    expect(list.querySelectorAll('.uk-session__digit')).toHaveLength(9);
    const first = list.visibleRows()[0]!.dataset.id;
    expect(list.selected).toBe(first);
    for (let i = 0; i < 20; i += 1) key(list, { key: 'j', code: 'KeyJ' });
    expect(list.selected).toBe(list.visibleRows()[20]?.dataset.id);
  });
});

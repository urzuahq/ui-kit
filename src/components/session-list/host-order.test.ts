import './session-list';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { SessionList } from './session-list';

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const row = (id: string, since: number, inside = ''): string =>
  `<article class="uk-session" data-id="${id}" data-state="needs-answer" data-since="-${since}">
    <span class="uk-session__title">${id}</span>
    <div class="uk-peek" data-send-on-pick hidden>${inside}</div>
  </article>`;

const option = (label: string, confirm = ''): string =>
  `<button class="uk-option" ${confirm && `data-confirm="${confirm}"`}><span class="uk-option__num"></span><span class="uk-option__label">${label}</span></button>`;

function mount(inside = ''): SessionList {
  render(
    `<uk-session-list>${row('new', 10, inside)}${row('old', 100)}</uk-session-list>`
  );
  return document.querySelector('uk-session-list') as SessionList;
}

const order = (list: SessionList): string[] =>
  list.visibleRows().map(r => r.dataset.id ?? '');

const settle = async (): Promise<void> => {
  await Promise.resolve();
  await vi.advanceTimersByTimeAsync(2000);
};

function peek(list: SessionList, id: string): void {
  list.select(id);
  list.dispatchEvent(
    new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })
  );
}

describe('session list order', () => {
  it('keeps the order the page sets, through later changes', async () => {
    const list = mount();
    expect(order(list)).toEqual(['old', 'new']);
    list.compare = (a, b) => (b.since ?? 0) - (a.since ?? 0);
    expect(order(list)).toEqual(['new', 'old']);
    list.insertAdjacentHTML('beforeend', row('mid', 50));
    await settle();
    expect(order(list)).toEqual(['new', 'mid', 'old']);
    list.compare = null;
    expect(order(list)).toEqual(['old', 'mid', 'new']);
  });

  it('regroups for a changed row, not for a change inside one', async () => {
    const list = mount('<p class="count">1</p>');
    await settle();
    const regroup = vi.spyOn(list, 'regroup');
    const count = list.querySelector('.count') as HTMLElement;
    count.textContent = '2';
    count.hidden = true;
    await settle();
    expect(regroup).not.toHaveBeenCalled();
    (list.querySelector('[data-id="new"]') as HTMLElement).dataset.state =
      'done';
    await settle();
    expect(regroup).toHaveBeenCalledTimes(1);
  });

  it('holds a regroup while focus is in the open peek', async () => {
    const list = mount(option('Yes'));
    peek(list, 'new');
    await settle();
    const regroup = vi.spyOn(list, 'regroup');
    (list.querySelector('.uk-option') as HTMLElement).focus();
    list.insertAdjacentHTML('beforeend', row('late', 500));
    await settle();
    expect(regroup).not.toHaveBeenCalled();
    (document.activeElement as HTMLElement).blur();
    await settle();
    expect(regroup).toHaveBeenCalled();
    expect(order(list)[0]).toBe('late');
  });
});

describe('an option that asks twice', () => {
  function answers(list: SessionList): string[] {
    const out: string[] = [];
    list.addEventListener('uk-answer', e =>
      out.push((e as CustomEvent).detail.answer)
    );
    return out;
  }

  it('sends on the second tap and keeps its number', async () => {
    const list = mount(option('Merge', 'Tap again to merge'));
    const out = answers(list);
    peek(list, 'new');
    const button = list.querySelector('.uk-option') as HTMLElement;
    button.click();
    await settle();
    expect(out).toEqual([]);
    expect(button.textContent).toBe('1Tap again to merge');
    button.click();
    await settle();
    expect(out).toEqual(['Merge']);
  });

  it('needs its number key twice too', async () => {
    const list = mount(option('Merge', 'Again'));
    const out = answers(list);
    peek(list, 'new');
    const press = (): boolean =>
      list.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: '1',
          code: 'Digit1',
          bubbles: true,
          cancelable: true,
        })
      );
    press();
    await settle();
    expect(out).toEqual([]);
    press();
    await settle();
    expect(out).toEqual(['Merge']);
  });
});

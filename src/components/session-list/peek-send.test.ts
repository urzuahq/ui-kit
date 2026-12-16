import './session-list';
import '../hold-button/hold-button';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { SessionList } from './session-list';

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const opt = (label: string, hold = false): string => {
  const button = `<button class="uk-option"><span class="uk-option__num"></span><span class="uk-option__body"><span class="uk-option__label">${label}</span></span></button>`;
  return `<li>${hold ? `<uk-hold-button>${button}</uk-hold-button>` : button}</li>`;
};

function mount(peek: string): { list: SessionList; peek: HTMLElement } {
  render(`<uk-session-list id="list">
    <article class="uk-session" data-id="ask" data-state="needs-answer" data-since="-30">
      <span class="uk-session__title">ask</span>
      <span class="uk-session__summary">s</span>
      ${peek}
    </article></uk-session-list>`);
  const list = document.querySelector('uk-session-list') as SessionList;
  const row = list.querySelector('[data-id="ask"]') as HTMLElement;
  row.click();
  list.select('ask');
  list.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: ' ',
      code: 'Space',
      bubbles: true,
      cancelable: true,
    })
  );
  return { list, peek: row.querySelector('.uk-peek') as HTMLElement };
}

const press = (el: Element, type: string): void => {
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0 }));
};

function answers(list: SessionList): string[] {
  const out: string[] = [];
  list.addEventListener('uk-answer', e =>
    out.push((e as CustomEvent).detail.answer)
  );
  return out;
}

describe('session peek sending', () => {
  it('adds a Send button when server markup has none', () => {
    const { list, peek } = mount(
      `<div class="uk-peek" hidden><ol class="uk-options">${opt('Yes')}${opt('No')}</ol></div>`
    );
    const out = answers(list);
    const send = peek.querySelector('[data-action="send"]') as HTMLElement;
    expect(send).not.toBeNull();
    (peek.querySelectorAll('.uk-option')[1] as HTMLElement).click();
    send.click();
    vi.advanceTimersByTime(2000);
    expect(out).toEqual(['No']);
  });

  it('sends on pick through the undo window when asked', () => {
    const { list, peek } = mount(
      `<div class="uk-peek" data-send-on-pick hidden><ol class="uk-options">${opt('Yes')}${opt('No')}</ol></div>`
    );
    const out = answers(list);
    expect(peek.querySelector('[data-action="send"]')).toBeNull();
    (peek.querySelectorAll('.uk-option')[0] as HTMLElement).click();
    expect(peek.hidden).toBe(true);
    expect(out).toEqual([]);
    vi.advanceTimersByTime(2000);
    expect(out).toEqual(['Yes']);
  });

  it('only sends on a full hold when Send is a hold button', () => {
    const { list, peek } = mount(
      `<div class="uk-peek" hidden><textarea class="uk-reply"></textarea><div class="uk-peek__actions"><uk-hold-button><button class="uk-btn" data-action="send">Hold to send</button></uk-hold-button></div></div>`
    );
    const out = answers(list);
    const reply = peek.querySelector('textarea') as HTMLTextAreaElement;
    reply.value = 'go';
    const send = peek.querySelector('[data-action="send"]') as HTMLElement;
    send.click();
    reply.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
    );
    vi.advanceTimersByTime(3000);
    expect(out).toEqual([]);
    press(send, 'pointerdown');
    vi.advanceTimersByTime(300);
    press(send, 'pointerup');
    vi.advanceTimersByTime(3000);
    expect(out).toEqual([]);
    press(send, 'pointerdown');
    vi.advanceTimersByTime(600);
    vi.advanceTimersByTime(2000);
    expect(out).toEqual(['go']);
  });

  it('picks a hold-wrapped option only on a full hold', () => {
    const { list, peek } = mount(
      `<div class="uk-peek" data-send-on-pick hidden><ol class="uk-options">${opt('Yes', true)}${opt('No')}</ol></div>`
    );
    const out = answers(list);
    const yes = peek.querySelector('uk-hold-button .uk-option') as HTMLElement;
    yes.click();
    list.dispatchEvent(
      new KeyboardEvent('keydown', { key: '1', code: 'Digit1', bubbles: true })
    );
    vi.advanceTimersByTime(3000);
    expect(out).toEqual([]);
    press(yes, 'pointerdown');
    vi.advanceTimersByTime(600);
    vi.advanceTimersByTime(2000);
    expect(out).toEqual(['Yes']);
  });
});

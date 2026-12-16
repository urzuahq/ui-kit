import './transcript';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { Transcript } from './transcript';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const HTML = `
<uk-transcript>
  <div class="uk-transcript">
    <article class="uk-turn uk-turn--user"><p>Fix the flaky test</p></article>
    <article class="uk-turn uk-turn--agent">
      <details class="uk-tool" data-status="succeeded">
        <summary class="uk-tool__head">Bash</summary>
        <div class="uk-tool__body"><pre>ok</pre></div>
      </details>
    </article>
    <article class="uk-turn uk-turn--agent"><p>Done</p></article>
  </div>
</uk-transcript>`;

function layout(
  scroller: HTMLElement,
  { height, client, top }: { height: number; client: number; top: number }
): void {
  Object.defineProperty(scroller, 'scrollHeight', {
    configurable: true,
    get: () => height,
  });
  Object.defineProperty(scroller, 'clientHeight', {
    configurable: true,
    get: () => client,
  });
  scroller.scrollTop = top;
}

function turn(text: string): HTMLElement {
  const node = document.createElement('article');
  node.className = 'uk-turn uk-turn--agent';
  node.textContent = text;
  return node;
}

function mount(): { host: Transcript; scroller: HTMLElement } {
  const host = render(HTML) as Transcript;
  const scroller = host.querySelector('.uk-transcript') as HTMLElement;
  return { host, scroller };
}

function key(target: Element, k: string): void {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
  );
}

describe('<uk-transcript>', () => {
  it('makes the scroller focusable and the turns reachable by script', () => {
    const { host, scroller } = mount();
    expect(scroller.tabIndex).toBe(0);
    expect(scroller.getAttribute('aria-label')).toBe('Transcript');
    expect(host.turns.every(t => t.tabIndex === -1)).toBe(true);
  });

  it('follows the tail when the reader is at the bottom', () => {
    const { host, scroller } = mount();
    layout(scroller, { height: 1000, client: 200, top: 800 });
    host.addTurns(turn('new'));
    expect(scroller.scrollTop).toBe(1000);
    expect(host.newCount).toBe(0);
    expect(
      host.querySelector<HTMLElement>('.uk-transcript__jump')?.hidden
    ).toBe(true);
  });

  it('counts new turns on the jump button when scrolled up', () => {
    const { host, scroller } = mount();
    layout(scroller, { height: 1000, client: 200, top: 100 });
    host.addTurns(turn('a'));
    host.addTurns(turn('b'));
    const jump = host.querySelector<HTMLElement>('.uk-transcript__jump');
    expect(scroller.scrollTop).toBe(100);
    expect(jump?.hidden).toBe(false);
    expect(jump?.textContent).toBe('Jump to latest · 2 new');
  });

  it('jumps to the tail on click and clears the count', () => {
    const { host, scroller } = mount();
    layout(scroller, { height: 1000, client: 200, top: 100 });
    host.addTurns(turn('a'));
    host.querySelector<HTMLElement>('.uk-transcript__jump')?.click();
    expect(scroller.scrollTop).toBe(1000);
    expect(host.newCount).toBe(0);
  });

  it('clears the count when the reader scrolls back to the bottom', () => {
    const { host, scroller } = mount();
    layout(scroller, { height: 1000, client: 200, top: 100 });
    host.addTurns(turn('a'));
    scroller.scrollTop = 790;
    scroller.dispatchEvent(new Event('scroll'));
    expect(host.newCount).toBe(0);
  });

  it('announces a burst of turns once', () => {
    const { host, scroller } = mount();
    layout(scroller, { height: 1000, client: 200, top: 800 });
    const live = host.querySelector('[role="status"]') as HTMLElement;
    host.addTurns(turn('a'));
    host.addTurns(turn('b'));
    host.addTurns(turn('c'));
    expect(live.textContent).toBe('');
    vi.advanceTimersByTime(1500);
    expect(live.textContent).toBe('3 new messages');
    host.addTurns(turn('d'));
    vi.advanceTimersByTime(1500);
    expect(live.textContent).toBe('1 new message');
  });

  it('moves between turns with j and k', () => {
    const { host } = mount();
    const turns = host.turns;
    host.focus();
    key(host, 'j');
    expect(document.activeElement).toBe(turns[0]);
    key(turns[0] as HTMLElement, 'j');
    expect(document.activeElement).toBe(turns[1]);
    key(turns[1] as HTMLElement, 'k');
    expect(document.activeElement).toBe(turns[0]);
    key(turns[0] as HTMLElement, 'k');
    expect(document.activeElement).toBe(turns[0]);
  });

  it('starts from the last turn on k when nothing is focused', () => {
    const { host } = mount();
    key(host, 'k');
    expect(document.activeElement).toBe(host.turns[2]);
  });

  it('ignores j, k and e while typing', () => {
    const { host } = mount();
    const input = document.createElement('textarea');
    host.append(input);
    key(input, 'j');
    expect(document.activeElement).not.toBe(host.turns[0]);
  });

  it('expands and collapses the focused tool call with e', () => {
    const { host } = mount();
    const turnEl = host.turns[1] as HTMLElement;
    const tool = turnEl.querySelector('details') as HTMLDetailsElement;
    turnEl.focus();
    key(turnEl, 'e');
    expect(tool.open).toBe(true);
    const summary = tool.querySelector('summary') as HTMLElement;
    summary.tabIndex = 0;
    summary.focus();
    key(summary, 'e');
    expect(tool.open).toBe(false);
  });
});

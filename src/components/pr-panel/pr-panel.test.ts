import './pr-panel';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { PrPanel } from './pr-panel';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(): PrPanel {
  return render(`
    <uk-pr-panel data-pr="failing" auto-archive="1000">
      <header class="uk-prpanel__head">
        <div class="uk-prpanel__actions">
          <button data-action="fix">Fix</button>
          <button data-action="merge">Merge</button>
          <button data-action="archive">Archive</button>
        </div>
      </header>
      <div role="tablist">
        <button role="tab" aria-selected="true" aria-controls="p1">Changes</button>
        <button role="tab" aria-selected="false" aria-controls="p2">Checks</button>
      </div>
      <div role="tabpanel" id="p1"></div>
      <div role="tabpanel" id="p2" hidden>
        <ul><li class="uk-check" data-state="failed" data-blocking>lint</li></ul>
      </div>
    </uk-pr-panel>`) as PrPanel;
}

describe('<uk-pr-panel>', () => {
  it('blocks merge while a blocking check is not done', async () => {
    const panel = mount();
    const merge = panel.querySelector(
      '[data-action="merge"]'
    ) as HTMLButtonElement;
    expect(merge.disabled).toBe(true);
    expect(panel.textContent).toContain('Merge blocked by 1 check');
    panel.querySelector('.uk-check')?.setAttribute('data-state', 'done');
    await Promise.resolve();
    expect(merge.disabled).toBe(false);
  });

  it('merges by key, then archives itself', async () => {
    const panel = mount();
    panel.querySelector('.uk-check')?.setAttribute('data-state', 'done');
    await Promise.resolve();
    const events: string[] = [];
    for (const t of ['uk-merge', 'uk-archive'])
      panel.addEventListener(t, () => events.push(t));
    panel.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'M',
        code: 'KeyM',
        ctrlKey: true,
        shiftKey: true,
        bubbles: true,
      })
    );
    expect(panel.dataset.pr).toBe('merged');
    vi.advanceTimersByTime(1000);
    expect(events).toEqual(['uk-merge', 'uk-archive']);
  });

  it('switches tabs with arrow keys', () => {
    const panel = mount();
    const [first, second] = panel.querySelectorAll<HTMLElement>('[role="tab"]');
    first?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
    );
    expect(second?.getAttribute('aria-selected')).toBe('true');
    expect((panel.querySelector('#p2') as HTMLElement).hidden).toBe(false);
    expect((panel.querySelector('#p1') as HTMLElement).hidden).toBe(true);
  });

  it('wires the ARIA tabs pattern from plain markup', () => {
    const panel = render(`
      <uk-pr-panel data-pr="ready">
        <div class="uk-tabs">
          <button>A</button><button>B</button><button>C</button>
        </div>
        <div role="tabpanel">a</div><div role="tabpanel">b</div><div role="tabpanel">c</div>
      </uk-pr-panel>`) as PrPanel;
    panel
      .querySelectorAll('.uk-tabs button')
      .forEach(b => b.setAttribute('role', 'tab'));
    panel.remove();
    document.body.append(panel);
    const tabs = [...panel.querySelectorAll<HTMLElement>('[role="tab"]')];
    const panels = [
      ...panel.querySelectorAll<HTMLElement>('[role="tabpanel"]'),
    ];
    expect(panel.querySelector('.uk-tabs')?.getAttribute('role')).toBe(
      'tablist'
    );
    expect(tabs.map(t => t.tabIndex)).toEqual([0, -1, -1]);
    expect(panels.map(p => p.hidden)).toEqual([false, true, true]);
    expect(tabs[1]?.getAttribute('aria-controls')).toBe(panels[1]?.id);
    expect(panels[1]?.getAttribute('aria-labelledby')).toBe(tabs[1]?.id);
  });

  it('moves tabs with Home, End and arrows, and fires uk-tab', () => {
    const panel = mount();
    const ids: string[] = [];
    panel.addEventListener('uk-tab', e =>
      ids.push((e as CustomEvent).detail.id)
    );
    const [first, second] = panel.querySelectorAll<HTMLElement>('[role="tab"]');
    second?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Home', bubbles: true })
    );
    expect(first?.getAttribute('aria-selected')).toBe('true');
    first?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true })
    );
    expect(second?.tabIndex).toBe(0);
    expect(first?.tabIndex).toBe(-1);
    expect(ids).toEqual(['p1', 'p2']);
  });

  it('shows a text line for needs-approval and changes requested', async () => {
    const panel = mount();
    panel.dataset.pr = 'approval';
    await Promise.resolve();
    expect(panel.textContent).toContain('Needs your approval');
    panel.dataset.pr = 'changes';
    await Promise.resolve();
    expect(panel.textContent).toContain('Changes requested');
    expect(panel.textContent).not.toContain('Needs your approval');
  });

  it('navigates check rows and opens one', () => {
    const panel = render(`
      <uk-pr-panel data-pr="failing">
        <div role="tabpanel" id="x">
          <ul class="uk-checks">
            <li class="uk-check" data-id="lint" data-state="failed"></li>
            <li class="uk-check" data-id="unit" data-state="done"></li>
          </ul>
        </div>
      </uk-pr-panel>`) as PrPanel;
    const [a, b] = panel.querySelectorAll<HTMLElement>('.uk-check');
    const seen: string[] = [];
    panel.addEventListener('uk-check', e =>
      seen.push((e as CustomEvent).detail.id)
    );
    expect([a?.tabIndex, b?.tabIndex]).toEqual([0, -1]);
    const press = (t: Element, key: string, code = key) =>
      t.dispatchEvent(
        new KeyboardEvent('keydown', {
          key,
          code,
          bubbles: true,
          cancelable: true,
        })
      );
    press(a as HTMLElement, 'j', 'KeyJ');
    expect(b?.getAttribute('aria-current')).toBe('true');
    expect(a?.getAttribute('aria-current')).toBe('false');
    press(b as HTMLElement, 'ArrowUp');
    expect(a?.tabIndex).toBe(0);
    press(a as HTMLElement, 'ArrowDown');
    press(b as HTMLElement, 'Enter');
    expect(seen).toEqual(['unit']);
  });

  it('ignores j/k while typing', () => {
    const panel = render(`
      <uk-pr-panel data-pr="failing">
        <ul><li class="uk-check"><input /></li><li class="uk-check"></li></ul>
      </uk-pr-panel>`) as PrPanel;
    panel
      .querySelector('input')
      ?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'j', code: 'KeyJ', bubbles: true })
      );
    expect(panel.querySelector('.uk-check')?.getAttribute('aria-current')).toBe(
      'true'
    );
  });
});

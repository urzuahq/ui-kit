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
});

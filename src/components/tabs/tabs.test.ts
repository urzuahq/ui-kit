import './tabs';

import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import type { TabDetail, Tabs } from './tabs';

afterEach(() => document.body.replaceChildren());

function mount(attrs = ''): Tabs {
  return render(`
    <uk-tabs class="uk-tabset uk-tabset--underline" ${attrs}>
      <div role="tablist" aria-label="Session">
        <button role="tab" id="t1" aria-controls="p1" aria-selected="false">Changes</button>
        <button role="tab" id="t2" aria-controls="p2" aria-selected="true">Checks <span class="uk-tabset__count">3</span></button>
        <button role="tab" id="t3" aria-controls="p3" aria-selected="false" disabled>Logs</button>
        <button role="tab" id="t4" aria-controls="p4" aria-selected="false">Notes</button>
      </div>
      <div role="tabpanel" id="p1" hidden>one</div>
      <div role="tabpanel" id="p2">two</div>
      <div role="tabpanel" id="p3" hidden>three</div>
      <div role="tabpanel" id="p4" hidden>four</div>
    </uk-tabs>`) as Tabs;
}

function key(target: Element, k: string): void {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
  );
}

const tab = (t: Tabs, id: string): HTMLElement =>
  t.querySelector(`#${id}`) as HTMLElement;

describe('<uk-tabs>', () => {
  it('keeps the server-selected tab and a single tab stop', () => {
    const t = mount();
    expect(tab(t, 't2').getAttribute('aria-selected')).toBe('true');
    expect(tab(t, 't2').tabIndex).toBe(0);
    expect(tab(t, 't1').tabIndex).toBe(-1);
    expect((t.querySelector('#p2') as HTMLElement).hidden).toBe(false);
    expect((t.querySelector('#p1') as HTMLElement).hidden).toBe(true);
    expect(t.querySelector('#p2')?.getAttribute('aria-labelledby')).toBe('t2');
  });

  it('selects on click and fires uk-tab', () => {
    const t = mount();
    const seen: string[] = [];
    t.addEventListener('uk-tab', e =>
      seen.push((e as CustomEvent<TabDetail>).detail.id)
    );
    tab(t, 't1').click();
    expect(tab(t, 't1').getAttribute('aria-selected')).toBe('true');
    expect((t.querySelector('#p1') as HTMLElement).hidden).toBe(false);
    expect((t.querySelector('#p2') as HTMLElement).hidden).toBe(true);
    expect(seen).toEqual(['p1']);
  });

  it('moves and selects with arrows, skipping disabled, wrapping, Home and End', () => {
    const t = mount();
    tab(t, 't2').focus();
    key(tab(t, 't2'), 'ArrowRight');
    expect(document.activeElement).toBe(tab(t, 't4'));
    expect(tab(t, 't4').getAttribute('aria-selected')).toBe('true');
    key(tab(t, 't4'), 'ArrowRight');
    expect(document.activeElement).toBe(tab(t, 't1'));
    key(tab(t, 't1'), 'ArrowLeft');
    expect(document.activeElement).toBe(tab(t, 't4'));
    key(tab(t, 't4'), 'Home');
    expect(document.activeElement).toBe(tab(t, 't1'));
    key(tab(t, 't1'), 'End');
    expect(document.activeElement).toBe(tab(t, 't4'));
  });

  it('only focuses in manual mode until Enter or Space', () => {
    const t = mount('manual');
    tab(t, 't2').focus();
    key(tab(t, 't2'), 'ArrowLeft');
    expect(document.activeElement).toBe(tab(t, 't1'));
    expect(tab(t, 't1').tabIndex).toBe(0);
    expect(tab(t, 't2').getAttribute('aria-selected')).toBe('true');
    expect((t.querySelector('#p1') as HTMLElement).hidden).toBe(true);
    key(tab(t, 't1'), 'Enter');
    expect(tab(t, 't1').getAttribute('aria-selected')).toBe('true');
    expect((t.querySelector('#p1') as HTMLElement).hidden).toBe(false);
  });
});

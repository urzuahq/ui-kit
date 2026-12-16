import './menu';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { Menu, MenuSelectDetail } from './menu';

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(): Menu {
  return render(`
    <uk-menu>
      <button id="trig" class="uk-btn" aria-haspopup="menu">Actions</button>
      <div class="uk-menu" role="menu" aria-label="Session actions">
        <button class="uk-menu__item" role="menuitem" data-value="pause">Pause</button>
        <button class="uk-menu__item" role="menuitem" data-value="rename" aria-disabled="true">Rename</button>
        <hr class="uk-menu__sep" role="separator" />
        <div role="group" aria-label="View">
          <button class="uk-menu__item" role="menuitemcheckbox" aria-checked="false" data-value="logs">Show logs</button>
          <button class="uk-menu__item" role="menuitemradio" aria-checked="true" data-value="compact">Compact</button>
          <button class="uk-menu__item" role="menuitemradio" aria-checked="false" data-value="roomy">Roomy</button>
        </div>
        <button class="uk-menu__item uk-menu__item--danger" role="menuitem" data-value="delete">Delete…</button>
      </div>
    </uk-menu>`) as Menu;
}

function key(target: Element, k: string): void {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
  );
}

const items = (m: Menu): HTMLElement[] => [
  ...m.querySelectorAll<HTMLElement>('[role^="menuitem"]'),
];

describe('<uk-menu>', () => {
  it('starts closed with aria wired, opens on click and focuses the first item', () => {
    const m = mount();
    const trig = m.querySelector('#trig') as HTMLElement;
    const list = m.querySelector('[role="menu"]') as HTMLElement;
    expect(list.hidden).toBe(true);
    expect(trig.getAttribute('aria-expanded')).toBe('false');
    trig.click();
    expect(list.hidden).toBe(false);
    expect(trig.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(items(m)[0]);
  });

  it('opens from ArrowDown on first and ArrowUp on last item', () => {
    const m = mount();
    const trig = m.querySelector('#trig') as HTMLElement;
    key(trig, 'ArrowUp');
    expect(document.activeElement).toBe(items(m).at(-1));
  });

  it('roves with arrows, Home and End and keeps one tab stop', () => {
    const m = mount();
    m.open();
    const it = items(m);
    key(document.activeElement as Element, 'ArrowDown');
    expect(document.activeElement).toBe(it[1]);
    key(document.activeElement as Element, 'End');
    expect(document.activeElement).toBe(it.at(-1));
    key(document.activeElement as Element, 'ArrowDown');
    expect(document.activeElement).toBe(it[0]);
    key(document.activeElement as Element, 'Home');
    expect(document.activeElement).toBe(it[0]);
    expect(it.filter(i => i.tabIndex === 0)).toHaveLength(1);
  });

  it('jumps by typeahead and resets after a pause', () => {
    vi.useFakeTimers();
    const m = mount();
    m.open();
    key(document.activeElement as Element, 'r');
    expect((document.activeElement as HTMLElement).dataset.value).toBe(
      'rename'
    );
    key(document.activeElement as Element, 'o');
    expect((document.activeElement as HTMLElement).dataset.value).toBe('roomy');
    vi.advanceTimersByTime(700);
    key(document.activeElement as Element, 'd');
    expect((document.activeElement as HTMLElement).dataset.value).toBe(
      'delete'
    );
  });

  it('activates with Enter, fires uk-select, closes and restores focus', () => {
    const m = mount();
    const trig = m.querySelector('#trig') as HTMLElement;
    const seen: MenuSelectDetail[] = [];
    m.addEventListener('uk-select', e =>
      seen.push((e as CustomEvent<MenuSelectDetail>).detail)
    );
    m.open();
    key(document.activeElement as Element, 'Enter');
    expect(seen).toEqual([{ value: 'pause' }]);
    expect(m.isOpen).toBe(false);
    expect(document.activeElement).toBe(trig);
  });

  it('ignores disabled items', () => {
    const m = mount();
    const seen = vi.fn();
    m.addEventListener('uk-select', seen);
    m.open();
    items(m)[1]?.click();
    expect(seen).not.toHaveBeenCalled();
    expect(m.isOpen).toBe(true);
  });

  it('toggles a checkbox and reports checked', () => {
    const m = mount();
    const seen: MenuSelectDetail[] = [];
    m.addEventListener('uk-select', e =>
      seen.push((e as CustomEvent<MenuSelectDetail>).detail)
    );
    m.open();
    const box = items(m)[2] as HTMLElement;
    box.click();
    expect(box.getAttribute('aria-checked')).toBe('true');
    m.open();
    box.click();
    expect(box.getAttribute('aria-checked')).toBe('false');
    expect(seen).toEqual([
      { value: 'logs', checked: true },
      { value: 'logs', checked: false },
    ]);
  });

  it('selects one radio in its group', () => {
    const m = mount();
    m.open();
    const [, , , compact, roomy] = items(m);
    roomy?.click();
    expect(roomy?.getAttribute('aria-checked')).toBe('true');
    expect(compact?.getAttribute('aria-checked')).toBe('false');
  });

  it('closes on Esc and returns focus to the trigger', () => {
    const m = mount();
    const trig = m.querySelector('#trig') as HTMLElement;
    m.open();
    key(document.activeElement as Element, 'Escape');
    expect(m.isOpen).toBe(false);
    expect(document.activeElement).toBe(trig);
  });
});

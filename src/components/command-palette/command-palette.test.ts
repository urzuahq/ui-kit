import './command-palette';

import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import type { CommandDetail, CommandPalette } from './command-palette';

afterEach(() => {
  document.body.replaceChildren();
});

function mount(): CommandPalette {
  return render(`
    <uk-command-palette global>
      <dialog class="uk-palette">
        <input class="uk-palette__input" />
        <ul class="uk-palette__list">
          <li class="uk-palette__heading" data-group="s">Sessions</li>
          <li class="uk-palette__item" data-id="a" data-group="s" data-state="needs-approval" data-agent="billing-worker" data-pr="412">Run migration</li>
          <li class="uk-palette__item" data-id="b" data-group="s" data-state="working" data-agent="search-indexer">Rebuild index</li>
          <li class="uk-palette__heading" data-group="c">Commands</li>
          <li class="uk-palette__item" data-id="c" data-group="c" data-keywords="theme dark">Toggle theme</li>
        </ul>
        <p class="uk-palette__empty" hidden>No matches</p>
      </dialog>
    </uk-command-palette>`) as CommandPalette;
}

const key = (target: EventTarget, init: KeyboardEventInit): void => {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  );
};

describe('<uk-command-palette>', () => {
  it('selects the first item and wires ARIA', () => {
    const p = mount();
    expect(p.selected?.dataset.id).toBe('a');
    expect(p.input?.getAttribute('aria-activedescendant')).toBe(p.selected?.id);
    expect(p.list?.getAttribute('role')).toBe('listbox');
  });

  it('filters by tokens and hides empty groups', () => {
    const p = mount();
    p.search('s:working');
    expect(p.visible.map(i => i.dataset.id)).toEqual(['b']);
    expect(
      (p.querySelector('[data-group="c"].uk-palette__heading') as HTMLElement)
        .hidden
    ).toBe(true);
    expect(p.querySelector('.uk-palette__filters')?.textContent).toBe(
      'State: working1 match'
    );
    p.search('theme');
    expect(p.visible.map(i => i.dataset.id)).toEqual(['c']);
    p.search('#412');
    expect(p.selected?.dataset.id).toBe('a');
    p.search('nothing here');
    expect((p.querySelector('.uk-palette__empty') as HTMLElement).hidden).toBe(
      false
    );
  });

  it('moves with arrows, wraps, and runs on Enter', () => {
    const p = mount();
    let ran = '';
    p.addEventListener(
      'uk-command',
      e => (ran = (e as CustomEvent<CommandDetail>).detail.id)
    );
    const dialog = p.dialog as HTMLDialogElement;
    key(dialog, { key: 'ArrowDown' });
    expect(p.selected?.dataset.id).toBe('b');
    key(dialog, { key: 'ArrowDown' });
    key(dialog, { key: 'ArrowDown' });
    expect(p.selected?.dataset.id).toBe('a');
    key(dialog, { key: 'ArrowUp' });
    key(dialog, { key: 'Enter' });
    expect(ran).toBe('c');
  });

  it('opens on mod+K and on uk-palette', () => {
    const p = mount();
    key(document, { key: 'k', code: 'KeyK', ctrlKey: true });
    expect(p.isOpen).toBe(true);
    key(document, { key: 'k', code: 'KeyK', ctrlKey: true });
    expect(p.isOpen).toBe(false);
    document.dispatchEvent(new CustomEvent('uk-palette'));
    expect(p.isOpen).toBe(true);
  });
});

describe('<uk-command-palette> with real-world content', () => {
  it('filters items that arrive while it is open', async () => {
    const p = mount();
    p.search('deploy');
    expect(p.visible).toHaveLength(0);
    p.list!.insertAdjacentHTML(
      'beforeend',
      '<li class="uk-palette__item" data-id="d" data-group="c">Deploy preview</li><li class="uk-palette__item" data-id="e" data-group="c">Open logs</li>'
    );
    await new Promise(r => setTimeout(r));
    expect(p.visible.map(i => i.dataset.id)).toEqual(['d']);
    expect(p.selected?.dataset.id).toBe('d');
    expect(p.querySelector<HTMLElement>('.uk-palette__empty')?.hidden).toBe(
      true
    );
  });

  it('adds a "No matches" message when the page has none', () => {
    const p = render(`
      <uk-command-palette>
        <dialog class="uk-palette"><input class="uk-palette__input" />
          <ul class="uk-palette__list"><li class="uk-palette__item" data-id="a">Alpha</li></ul>
        </dialog>
      </uk-command-palette>`) as CommandPalette;
    const empty = p.querySelector<HTMLElement>('.uk-palette__empty')!;
    expect(empty.hidden).toBe(true);
    p.search('zzz');
    expect(empty.hidden).toBe(false);
    expect(empty.textContent).toBe('No matches');
  });

  it('does not run a command on the Enter that confirms an input method', () => {
    const p = mount();
    let ran = false;
    p.addEventListener('uk-command', () => (ran = true));
    key(p.input!, { key: 'Enter', code: 'Enter', isComposing: true });
    expect(ran).toBe(false);
  });

  it('keeps up with a thousand items', () => {
    const p = mount();
    p.list!.insertAdjacentHTML(
      'beforeend',
      Array.from(
        { length: 1000 },
        (_, i) =>
          `<li class="uk-palette__item" data-id="n${i}" data-group="c">Session ${i}</li>`
      ).join('')
    );
    p.refresh();
    p.search('session 999');
    expect(p.visible.map(i => i.dataset.id)).toEqual(['n999']);
  });
});

import './combobox';

import { afterEach, describe, expect, it } from 'vitest';

import { handleEscape } from '../../core/keys';
import { render } from '../../test-utils';
import type { ComboboxDetail, UkCombobox } from './combobox';

afterEach(() => {
  document.body.replaceChildren();
});

const OPTIONS = `
  <li role="option" data-value="mac-mini">mac-mini</li>
  <li role="option" data-value="devbox">devbox</li>
  <li role="option" data-value="build-farm">build-farm</li>
  <li role="option" data-value="laptop" aria-disabled="true">laptop</li>`;

function mount(attrs = '', options = OPTIONS): UkCombobox {
  return render(`
    <form>
      <uk-combobox name="machine" ${attrs}>
        <div class="uk-combobox__control">
          <input class="uk-combobox__input" aria-label="Machine" />
        </div>
        <ul class="uk-combobox__list">${options}</ul>
      </uk-combobox>
    </form>`).querySelector('uk-combobox') as unknown as UkCombobox;
}

const key = (c: UkCombobox, k: string): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', {
    key: k,
    bubbles: true,
    cancelable: true,
  });
  c.input?.dispatchEvent(event);
  return event;
};

function type(c: UkCombobox, value: string): void {
  const input = c.input as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

const shown = (c: UkCombobox): string[] =>
  c.options.filter(o => !o.hidden).map(o => o.dataset.value ?? '');

const hiddenValues = (c: UkCombobox): string[] =>
  [...c.querySelectorAll<HTMLInputElement>('input[type="hidden"]')].map(
    i => i.value
  );

describe('<uk-combobox>', () => {
  it('wires combobox and listbox ARIA', () => {
    const c = mount();
    const input = c.input as HTMLInputElement;
    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.getAttribute('aria-controls')).toBe(c.list?.id);
    expect(input.getAttribute('aria-autocomplete')).toBe('list');
    expect(c.list?.getAttribute('role')).toBe('listbox');
    expect(c.isOpen).toBe(false);
  });

  it('opens with ArrowDown and tracks the active option', () => {
    const c = mount();
    key(c, 'ArrowDown');
    expect(c.isOpen).toBe(true);
    expect(c.input?.getAttribute('aria-expanded')).toBe('true');
    const first = c.options[0] as HTMLElement;
    expect(c.input?.getAttribute('aria-activedescendant')).toBe(first.id);
    key(c, 'ArrowDown');
    expect(c.input?.getAttribute('aria-activedescendant')).toBe(
      c.options[1]?.id
    );
    key(c, 'ArrowDown');
    key(c, 'ArrowDown');
    expect(c.input?.getAttribute('aria-activedescendant')).toBe(first.id);
    key(c, 'ArrowUp');
    expect(c.input?.getAttribute('aria-activedescendant')).toBe(
      c.options[2]?.id
    );
  });

  it('jumps with Home and End', () => {
    const c = mount();
    key(c, 'ArrowDown');
    key(c, 'End');
    expect(c.options[2]?.hasAttribute('data-active')).toBe(true);
    key(c, 'Home');
    expect(c.options[0]?.hasAttribute('data-active')).toBe(true);
  });

  it('filters as you type and shows No matches', () => {
    const c = mount();
    type(c, 'FARM');
    expect(c.isOpen).toBe(true);
    expect(shown(c)).toEqual(['build-farm']);
    expect(c.options[2]?.hasAttribute('data-active')).toBe(true);
    type(c, 'zzz');
    expect(shown(c)).toEqual([]);
    const empty = c.querySelector('.uk-combobox__empty') as HTMLElement;
    expect(empty.hidden).toBe(false);
    expect(empty.textContent).toBe('No matches');
    expect(c.input?.hasAttribute('aria-activedescendant')).toBe(false);
  });

  it('selects with Enter, closes, and posts the value', () => {
    const c = mount();
    let values: string[] = [];
    c.addEventListener(
      'uk-change',
      e => (values = (e as CustomEvent<ComboboxDetail>).detail.values)
    );
    type(c, 'dev');
    const enter = key(c, 'Enter');
    expect(enter.defaultPrevented).toBe(true);
    expect(values).toEqual(['devbox']);
    expect(c.isOpen).toBe(false);
    expect(c.input?.value).toBe('devbox');
    expect(hiddenValues(c)).toEqual(['devbox']);
    const form = c.closest('form') as HTMLFormElement;
    expect(new FormData(form).get('machine')).toBe('devbox');
    expect(c.options[1]?.getAttribute('aria-selected')).toBe('true');
  });

  it('lets Enter submit when closed', () => {
    const c = mount();
    expect(key(c, 'Enter').defaultPrevented).toBe(false);
  });

  it('selects with the mouse', () => {
    const c = mount();
    key(c, 'ArrowDown');
    (c.options[2] as HTMLElement).click();
    expect(c.values).toEqual(['build-farm']);
    expect(c.input?.value).toBe('build-farm');
  });

  it('skips disabled options', () => {
    const c = mount();
    key(c, 'ArrowDown');
    key(c, 'End');
    expect(c.options[3]?.hasAttribute('data-active')).toBe(false);
    (c.options[3] as HTMLElement).click();
    expect(c.values).toEqual([]);
  });

  it('closes on Escape and restores the chosen text', () => {
    const c = mount();
    c.values = ['devbox'];
    type(c, 'mac');
    expect(c.isOpen).toBe(true);
    const esc = key(c, 'Escape');
    expect(esc.defaultPrevented).toBe(true);
    expect(c.isOpen).toBe(false);
    expect(c.input?.value).toBe('devbox');
  });

  it('closes through the shared Esc layers', () => {
    const c = mount();
    key(c, 'ArrowDown');
    expect(handleEscape()).toBe(true);
    expect(c.isOpen).toBe(false);
    expect(handleEscape()).toBe(false);
  });

  it('closes when focus leaves', () => {
    const c = mount();
    key(c, 'ArrowDown');
    c.input?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(c.isOpen).toBe(false);
  });

  it('reads server-selected options', () => {
    const c = mount(
      '',
      `<li role="option" data-value="a">alpha</li><li role="option" data-value="b" aria-selected="true">beta</li>`
    );
    expect(c.values).toEqual(['b']);
    expect(c.input?.value).toBe('beta');
    expect(hiddenValues(c)).toEqual(['b']);
  });

  it('can render open from server markup', () => {
    const c = mount('data-open');
    expect(c.isOpen).toBe(true);
    expect(c.input?.getAttribute('aria-expanded')).toBe('true');
  });

  describe('multiple', () => {
    it('toggles values, keeps the list open and shows chips', () => {
      const c = mount('multiple');
      expect(c.list?.getAttribute('aria-multiselectable')).toBe('true');
      type(c, 'mac');
      key(c, 'Enter');
      expect(c.isOpen).toBe(true);
      expect(c.input?.value).toBe('');
      expect(shown(c).length).toBe(4);
      key(c, 'ArrowDown');
      key(c, 'Enter');
      expect(c.values).toEqual(['mac-mini', 'devbox']);
      const chips = [...c.querySelectorAll('.uk-combobox__chip')].map(
        chip => chip.firstChild?.textContent
      );
      expect(chips).toEqual(['mac-mini', 'devbox']);
      expect(hiddenValues(c)).toEqual(['mac-mini', 'devbox']);
      expect(
        new FormData(c.closest('form') as HTMLFormElement).getAll('machine')
      ).toEqual(['mac-mini', 'devbox']);
    });

    it('toggles a chosen option off', () => {
      const c = mount('multiple');
      key(c, 'ArrowDown');
      key(c, 'Enter');
      expect(c.values).toEqual(['mac-mini']);
      key(c, 'Enter');
      expect(c.values).toEqual([]);
      expect(hiddenValues(c)).toEqual([]);
    });

    it('removes a chip with its button', () => {
      const c = mount('multiple');
      c.values = ['mac-mini', 'devbox'];
      let values: string[] = [];
      c.addEventListener(
        'uk-change',
        e => (values = (e as CustomEvent<ComboboxDetail>).detail.values)
      );
      const remove = c.querySelector(
        '[aria-label="Remove mac-mini"]'
      ) as HTMLButtonElement;
      remove.click();
      expect(values).toEqual(['devbox']);
      expect(c.querySelectorAll('.uk-combobox__chip').length).toBe(1);
    });

    it('removes the last chip with Backspace on an empty input', () => {
      const c = mount('multiple');
      c.values = ['mac-mini', 'devbox'];
      key(c, 'Backspace');
      expect(c.values).toEqual(['mac-mini']);
      type(c, 'x');
      key(c, 'Backspace');
      expect(c.values).toEqual(['mac-mini']);
    });
  });
});

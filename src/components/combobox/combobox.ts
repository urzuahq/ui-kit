import { define, el, nextId } from '../../core/dom';
import { matches, pushEscape } from '../../core/keys';

export interface ComboboxDetail {
  values: string[];
}

/**
 * `<uk-combobox name="machine" multiple>` around an `input.uk-combobox__input`
 * and a `ul.uk-combobox__list` of `<li role="option" data-value>` rows, the
 * ARIA combobox with a listbox popup. `aria-selected="true"` on a row marks it
 * chosen at load. Typing filters, the arrows, Home and End move, Enter picks,
 * Esc closes. With `multiple`, picks show as removable chips. Hidden inputs
 * named by `name` carry the values in a plain form post. Fires `uk-change`
 * with `{ values }`.
 */
export class UkCombobox extends HTMLElement {
  private chosen: string[] = [];
  private active: HTMLElement | null = null;
  private typed = false;
  private popEscape: (() => void) | null = null;
  private chips = el('span', { class: 'uk-combobox__chips' });
  private status = el('span', {
    class: 'uk-sr-only',
    role: 'status',
    'aria-live': 'polite',
  });

  connectedCallback(): void {
    const { input, list } = this;
    if (!input || !list) return;
    if (!list.id) list.id = nextId('uk-combobox-list');
    list.setAttribute('role', 'listbox');
    if (this.multiple) list.setAttribute('aria-multiselectable', 'true');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-haspopup', 'listbox');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('autocomplete', 'off');
    input.disabled = this.hasAttribute('disabled') || input.disabled;
    for (const option of this.options) {
      option.setAttribute('role', 'option');
      if (!option.id) option.id = nextId('uk-option');
    }
    if (!this.empty) {
      list.append(
        el(
          'li',
          { class: 'uk-combobox__empty', role: 'presentation', hidden: '' },
          'No matches'
        )
      );
    }
    (this.control ?? this).prepend(this.chips);
    this.append(this.status);
    const initial = this.options
      .filter(o => o.getAttribute('aria-selected') === 'true')
      .map(o => o.dataset.value ?? '');
    this.chosen = this.multiple ? initial : initial.slice(0, 1);
    this.paint();
    input.addEventListener('input', this.onInput);
    input.addEventListener('keydown', this.onKeyDown);
    this.addEventListener('focusout', this.onFocusOut);
    this.control?.addEventListener('click', this.onControlClick);
    this.chips.addEventListener('click', this.onChipClick);
    list.addEventListener('mousedown', this.onListMouseDown);
    list.addEventListener('click', this.onListClick);
    list.addEventListener('pointermove', this.onPointerMove);
    document.addEventListener('pointerdown', this.onOutside);
    if (this.hasAttribute('data-open')) this.open();
  }

  disconnectedCallback(): void {
    this.input?.removeEventListener('input', this.onInput);
    this.input?.removeEventListener('keydown', this.onKeyDown);
    this.removeEventListener('focusout', this.onFocusOut);
    this.control?.removeEventListener('click', this.onControlClick);
    this.chips.removeEventListener('click', this.onChipClick);
    this.list?.removeEventListener('mousedown', this.onListMouseDown);
    this.list?.removeEventListener('click', this.onListClick);
    this.list?.removeEventListener('pointermove', this.onPointerMove);
    document.removeEventListener('pointerdown', this.onOutside);
    this.popEscape?.();
    this.popEscape = null;
  }

  get input(): HTMLInputElement | null {
    return this.querySelector('.uk-combobox__input');
  }

  get list(): HTMLElement | null {
    return this.querySelector('.uk-combobox__list');
  }

  private get control(): HTMLElement | null {
    return this.querySelector('.uk-combobox__control');
  }

  private get empty(): HTMLElement | null {
    return this.querySelector('.uk-combobox__empty');
  }

  get options(): HTMLElement[] {
    return [
      ...this.querySelectorAll<HTMLElement>('[role="option"], li[data-value]'),
    ];
  }

  get multiple(): boolean {
    return this.hasAttribute('multiple');
  }

  get isOpen(): boolean {
    return this.hasAttribute('data-open');
  }

  get values(): string[] {
    return [...this.chosen];
  }

  set values(values: string[]) {
    this.chosen = this.multiple ? [...values] : values.slice(0, 1);
    this.paint();
  }

  open(): void {
    const input = this.input;
    if (this.isOpen && this.popEscape) return;
    if (!input || input.disabled) return;
    this.setAttribute('data-open', '');
    input.setAttribute('aria-expanded', 'true');
    this.popEscape ??= pushEscape(() => {
      if (!this.isOpen) return false;
      this.close();
    });
    this.filter();
    this.setActive(
      this.visible.find(o => this.chosen.includes(o.dataset.value ?? '')) ??
        this.visible[0] ??
        null
    );
  }

  close(): void {
    this.removeAttribute('data-open');
    this.input?.setAttribute('aria-expanded', 'false');
    this.input?.removeAttribute('aria-activedescendant');
    this.popEscape?.();
    this.popEscape = null;
    this.setActive(null);
    this.typed = false;
    this.paintInput();
    this.filter();
  }

  private get visible(): HTMLElement[] {
    return this.options.filter(o => !o.hidden && !this.isDisabled(o));
  }

  private isDisabled(option: HTMLElement): boolean {
    return option.getAttribute('aria-disabled') === 'true';
  }

  private labelOf(option: HTMLElement): string {
    return option.dataset.label ?? option.textContent?.trim() ?? '';
  }

  private optionFor(value: string): HTMLElement | undefined {
    return this.options.find(o => o.dataset.value === value);
  }

  private filter(): void {
    const query = this.typed
      ? (this.input?.value.trim().toLowerCase() ?? '')
      : '';
    for (const option of this.options) {
      const text = `${this.labelOf(option)} ${option.dataset.keywords ?? ''}`;
      option.hidden = query !== '' && !text.toLowerCase().includes(query);
    }
    const shown = this.options.filter(o => !o.hidden).length;
    const empty = this.empty;
    if (empty) empty.hidden = shown > 0 || !this.isOpen;
    this.status.textContent = !this.isOpen
      ? ''
      : shown === 0
        ? (empty?.textContent ?? 'No matches')
        : `${shown} ${shown === 1 ? 'option' : 'options'}`;
    if (this.active && (this.active.hidden || !this.isOpen)) {
      this.setActive(this.isOpen ? (this.visible[0] ?? null) : null);
    } else if (!this.active && this.isOpen) {
      this.setActive(this.visible[0] ?? null);
    }
  }

  private setActive(option: HTMLElement | null): void {
    for (const o of this.options)
      o.toggleAttribute('data-active', o === option);
    this.active = option;
    const input = this.input;
    if (option) {
      input?.setAttribute('aria-activedescendant', option.id);
      this.reveal(option);
    } else {
      input?.removeAttribute('aria-activedescendant');
    }
  }

  private reveal(option: HTMLElement): void {
    const list = this.list;
    if (!list) return;
    const top = option.offsetTop;
    const bottom = top + option.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight)
      list.scrollTop = bottom - list.clientHeight;
  }

  private move(delta: number): void {
    const visible = this.visible;
    if (!visible.length) return;
    const at = this.active ? visible.indexOf(this.active) : -1;
    const next = at < 0 ? (delta > 0 ? 0 : visible.length - 1) : at + delta;
    this.setActive(visible[(next + visible.length) % visible.length] ?? null);
  }

  private pick(option: HTMLElement | null): void {
    const value = option?.dataset.value;
    if (!option || value === undefined || this.isDisabled(option)) return;
    const before = this.chosen.join('\n');
    if (this.multiple) {
      this.chosen = this.chosen.includes(value)
        ? this.chosen.filter(v => v !== value)
        : [...this.chosen, value];
      this.typed = false;
      if (this.input) this.input.value = '';
      this.paint();
      this.filter();
      this.setActive(option.hidden ? null : option);
    } else {
      this.chosen = [value];
      this.close();
      this.paint();
    }
    if (before !== this.chosen.join('\n')) this.emit();
  }

  private removeValue(value: string): void {
    this.chosen = this.chosen.filter(v => v !== value);
    this.paint();
    this.emit();
    this.input?.focus();
  }

  private emit(): void {
    this.dispatchEvent(
      new CustomEvent<ComboboxDetail>('uk-change', {
        bubbles: true,
        detail: { values: this.values },
      })
    );
  }

  private paintInput(): void {
    const input = this.input;
    if (!input) return;
    const first = this.chosen[0];
    const option = first === undefined ? undefined : this.optionFor(first);
    input.value = this.multiple || !option ? '' : this.labelOf(option);
  }

  private paint(): void {
    for (const option of this.options) {
      option.setAttribute(
        'aria-selected',
        String(this.chosen.includes(option.dataset.value ?? ''))
      );
    }
    this.paintInput();
    this.chips.replaceChildren(
      ...(this.multiple ? this.chosen : []).map(value => {
        const option = this.optionFor(value);
        const label = option ? this.labelOf(option) : value;
        return el(
          'span',
          { class: 'uk-chip uk-combobox__chip', 'data-value': value },
          label,
          el(
            'button',
            {
              type: 'button',
              class: 'uk-combobox__chip-remove',
              'aria-label': `Remove ${label}`,
              'data-value': value,
              ...(this.input?.disabled ? { disabled: '' } : {}),
            },
            el('span', {
              class: 'uk-icon uk-icon--sm',
              'data-icon': 'x',
              'aria-hidden': 'true',
            })
          )
        );
      })
    );
    for (const stale of this.querySelectorAll('.uk-combobox__value')) {
      stale.remove();
    }
    const name = this.getAttribute('name');
    if (!name) return;
    const disabled = this.input?.disabled ?? false;
    for (const value of this.chosen.length
      ? this.chosen
      : this.multiple
        ? []
        : ['']) {
      const hidden = el('input', {
        type: 'hidden',
        class: 'uk-combobox__value',
        name,
        value,
      });
      hidden.disabled = disabled;
      this.append(hidden);
    }
  }

  private onInput = (): void => {
    this.typed = true;
    if (!this.isOpen) this.open();
    this.filter();
    this.setActive(this.visible[0] ?? null);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.isComposing) return;
    if (matches(event, 'arrowdown') || matches(event, 'alt+arrowdown')) {
      event.preventDefault();
      if (this.isOpen) this.move(1);
      else this.open();
    } else if (matches(event, 'arrowup') || matches(event, 'alt+arrowup')) {
      event.preventDefault();
      if (this.isOpen) this.move(-1);
      else {
        this.open();
        this.setActive(this.visible[this.visible.length - 1] ?? null);
      }
    } else if (this.isOpen && matches(event, 'home')) {
      event.preventDefault();
      this.setActive(this.visible[0] ?? null);
    } else if (this.isOpen && matches(event, 'end')) {
      event.preventDefault();
      this.setActive(this.visible[this.visible.length - 1] ?? null);
    } else if (this.isOpen && matches(event, 'enter')) {
      event.preventDefault();
      this.pick(this.active);
    } else if (this.isOpen && matches(event, 'escape')) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    } else if (
      matches(event, 'backspace') &&
      this.multiple &&
      this.input?.value === ''
    ) {
      const last = this.chosen[this.chosen.length - 1];
      if (last !== undefined) this.removeValue(last);
    }
  };

  private onFocusOut = (event: FocusEvent): void => {
    if (!this.contains(event.relatedTarget as Node | null)) this.close();
  };

  private onOutside = (event: Event): void => {
    if (this.isOpen && !this.contains(event.target as Node)) this.close();
  };

  private onControlClick = (event: Event): void => {
    const target = event.target as HTMLElement;
    if (target.closest('.uk-combobox__chip-remove')) return;
    if (this.isOpen && target.closest('.uk-icon')) {
      this.close();
      this.input?.focus();
      return;
    }
    this.input?.focus();
    this.open();
  };

  private onChipClick = (event: Event): void => {
    const button = (event.target as HTMLElement).closest<HTMLElement>(
      '.uk-combobox__chip-remove'
    );
    if (button?.dataset.value !== undefined)
      this.removeValue(button.dataset.value);
  };

  private onListMouseDown = (event: Event): void => {
    event.preventDefault();
  };

  private onListClick = (event: Event): void => {
    const option = (event.target as HTMLElement).closest<HTMLElement>(
      '[role="option"]'
    );
    this.pick(option);
  };

  private onPointerMove = (event: Event): void => {
    const option = (event.target as HTMLElement).closest<HTMLElement>(
      '[role="option"]'
    );
    if (option && option !== this.active && !this.isDisabled(option)) {
      this.setActive(option);
    }
  };
}

define('uk-combobox', UkCombobox);

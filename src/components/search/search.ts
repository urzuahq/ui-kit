import { define, el, isTyping } from '../../core/dom';
import { matches } from '../../core/keys';

export interface SearchDetail {
  query: string;
}

const DEBOUNCE = 150;

/**
 * `<uk-search shortcut="/">` around `.uk-search` with an `input type=search`.
 * It shows a clear button while the field has text, focuses the field on the
 * `shortcut` key (default `/`) when `shortcut` is set and the user is not
 * typing elsewhere, and fires `uk-search` with `{ query }` 150ms after the
 * last keystroke. Enter and clear fire at once; Esc clears.
 */
export class UkSearch extends HTMLElement {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private last = '';
  private clearButton: HTMLButtonElement | null = null;

  connectedCallback(): void {
    const input = this.input;
    if (!input) return;
    this.last = input.value;
    this.clearButton = this.querySelector('.uk-search__clear');
    if (!this.clearButton) {
      this.clearButton = el(
        'button',
        {
          class: 'uk-search__clear',
          type: 'button',
          'aria-label': 'Clear search',
        },
        el('span', {
          class: 'uk-icon',
          'data-icon': 'x',
          'aria-hidden': 'true',
        })
      );
      input.after(this.clearButton);
    }
    const key = this.shortcut;
    if (key) {
      input.setAttribute('aria-keyshortcuts', key);
      if (!this.querySelector('.uk-search__kbd')) {
        const kbd = el('kbd', { class: 'uk-kbd uk-search__kbd' }, key);
        kbd.setAttribute('aria-hidden', 'true');
        (this.querySelector('.uk-search') ?? this).append(kbd);
      }
      document.addEventListener('keydown', this.onShortcut);
    }
    input.addEventListener('input', this.onInput);
    input.addEventListener('keydown', this.onKeyDown);
    this.clearButton.addEventListener('click', this.onClear);
    this.reflect();
  }

  disconnectedCallback(): void {
    clearTimeout(this.timer);
    document.removeEventListener('keydown', this.onShortcut);
    this.input?.removeEventListener('input', this.onInput);
    this.input?.removeEventListener('keydown', this.onKeyDown);
    this.clearButton?.removeEventListener('click', this.onClear);
  }

  get input(): HTMLInputElement | null {
    return this.querySelector('input');
  }

  get shortcut(): string | null {
    if (!this.hasAttribute('shortcut')) return null;
    return this.getAttribute('shortcut') || '/';
  }

  get query(): string {
    return this.input?.value ?? '';
  }

  clear(): void {
    const input = this.input;
    if (!input) return;
    input.value = '';
    this.reflect();
    this.emit();
    input.focus();
  }

  private reflect(): void {
    const filled = this.query !== '';
    if (this.clearButton) this.clearButton.hidden = !filled;
    (this.querySelector('.uk-search') ?? this).toggleAttribute(
      'data-filled',
      filled
    );
  }

  private emit = (): void => {
    clearTimeout(this.timer);
    const query = this.query;
    if (query === this.last) return;
    this.last = query;
    this.dispatchEvent(
      new CustomEvent<SearchDetail>('uk-search', {
        bubbles: true,
        detail: { query },
      })
    );
  };

  private onInput = (): void => {
    this.reflect();
    clearTimeout(this.timer);
    this.timer = setTimeout(this.emit, DEBOUNCE);
  };

  private onClear = (): void => {
    this.clear();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter') {
      this.emit();
    } else if (event.key === 'Escape' && this.query !== '') {
      event.preventDefault();
      event.stopPropagation();
      this.clear();
    }
  };

  private onShortcut = (event: KeyboardEvent): void => {
    const key = this.shortcut;
    if (!key || event.defaultPrevented || isTyping(event)) return;
    if (!matches(event, key)) return;
    const input = this.input;
    if (!input || input.disabled) return;
    event.preventDefault();
    input.focus();
    input.select();
  };
}

define('uk-search', UkSearch);

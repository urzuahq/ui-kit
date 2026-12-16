import { define, el, nextId } from '../../core/dom';
import { matches } from '../../core/keys';
import {
  FILTER_LABEL,
  type FilterKey,
  matchesQuery,
  type PaletteItemData,
  parseQuery,
} from './query';

export interface CommandDetail {
  id: string;
  item: HTMLElement;
}

function itemData(item: HTMLElement): PaletteItemData {
  return {
    text: `${item.textContent ?? ''} ${item.dataset.keywords ?? ''}`,
    state: item.dataset.state,
    agent: item.dataset.agent,
    machine: item.dataset.machine,
    pr: item.dataset.pr,
  };
}

/**
 * `<uk-command-palette global>` around a `dialog.uk-palette` with an input
 * and a `.uk-palette__list` of `.uk-palette__item[data-id]` rows. Rows may
 * carry `data-state`, `data-agent`, `data-machine`, `data-pr` and
 * `data-keywords` for the `s:` `a:` `m:` `#` filters. With `global`, mod+K
 * and the `uk-palette` event open it. Enter fires `uk-command`.
 */
export class CommandPalette extends HTMLElement {
  private filters = el('div', {
    class: 'uk-palette__filters',
    'aria-live': 'polite',
  });
  private observer: MutationObserver | null = null;
  private refreshQueued = false;

  connectedCallback(): void {
    const { dialog, input, list } = this;
    if (!dialog || !input || !list) return;
    if (!list.id) list.id = nextId('uk-palette-list');
    list.setAttribute('role', 'listbox');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', 'true');
    input.setAttribute('autocomplete', 'off');
    if (!this.contains(this.filters)) input.after(this.filters);
    if (!this.querySelector('.uk-palette__empty')) {
      list.after(
        el(
          'p',
          { class: 'uk-palette__empty', role: 'status', hidden: '' },
          'No matches'
        )
      );
    }
    // Items may arrive after the palette opens; re-filter once per batch.
    this.observer ??= new MutationObserver(() => {
      if (this.refreshQueued) return;
      this.refreshQueued = true;
      queueMicrotask(() => {
        this.refreshQueued = false;
        this.filter();
      });
    });
    this.observer.observe(list, { childList: true, subtree: true });
    input.addEventListener('input', this.filter);
    dialog.addEventListener('keydown', this.onKeyDown);
    list.addEventListener('click', this.onClick);
    list.addEventListener('pointermove', this.onPointerMove);
    if (this.hasAttribute('global')) {
      document.addEventListener('keydown', this.onGlobalKey);
      document.addEventListener('uk-palette', this.open);
    }
    this.filter();
  }

  disconnectedCallback(): void {
    this.observer?.disconnect();
    this.input?.removeEventListener('input', this.filter);
    this.dialog?.removeEventListener('keydown', this.onKeyDown);
    this.list?.removeEventListener('click', this.onClick);
    this.list?.removeEventListener('pointermove', this.onPointerMove);
    document.removeEventListener('keydown', this.onGlobalKey);
    document.removeEventListener('uk-palette', this.open);
  }

  get dialog(): HTMLDialogElement | null {
    return this.querySelector('dialog');
  }

  get input(): HTMLInputElement | null {
    return this.querySelector('.uk-palette__input');
  }

  get list(): HTMLElement | null {
    return this.querySelector('.uk-palette__list');
  }

  get items(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('.uk-palette__item')];
  }

  get visible(): HTMLElement[] {
    return this.items.filter(i => !i.hidden);
  }

  get selected(): HTMLElement | null {
    return this.querySelector('.uk-palette__item[aria-selected="true"]');
  }

  get isOpen(): boolean {
    return this.dialog?.open ?? false;
  }

  open = (): void => {
    const dialog = this.dialog;
    if (!dialog || dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    this.input?.select();
    this.input?.focus();
  };

  close(): void {
    const dialog = this.dialog;
    if (!dialog) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  /** Sets the query text, as if typed. */
  search(text: string): void {
    if (!this.input) return;
    this.input.value = text;
    this.filter();
  }

  /** Re-applies the query; call after adding or removing items. */
  refresh(): void {
    this.filter();
  }

  private filter = (): void => {
    const q = parseQuery(this.input?.value ?? '');
    for (const item of this.items) {
      item.setAttribute('role', 'option');
      if (!item.id) item.id = nextId('uk-palette-item');
      item.hidden = !matchesQuery(itemData(item), q);
    }
    for (const heading of this.querySelectorAll<HTMLElement>(
      '.uk-palette__heading[data-group]'
    )) {
      heading.setAttribute('role', 'presentation');
      heading.hidden = !this.items.some(
        i => !i.hidden && i.dataset.group === heading.dataset.group
      );
    }
    const empty = this.querySelector<HTMLElement>('.uk-palette__empty');
    const count = this.visible.length;
    if (empty) empty.hidden = count > 0;
    this.filters.replaceChildren(
      ...(['s', 'a', 'm', 'pr'] as FilterKey[]).flatMap(key =>
        q[key].map(v =>
          el(
            'span',
            { class: 'uk-chip', 'data-tone': 'working' },
            `${FILTER_LABEL[key]}: ${key === 'pr' ? '#' : ''}${v}`
          )
        )
      )
    );
    if (this.filters.childElementCount) {
      this.filters.append(
        el(
          'span',
          { class: 'uk-palette__count' },
          `${count} ${count === 1 ? 'match' : 'matches'}`
        )
      );
    }
    const current = this.selected;
    this.select(
      current && !current.hidden ? current : (this.visible[0] ?? null)
    );
  };

  private select(item: HTMLElement | null): void {
    for (const i of this.items)
      i.setAttribute('aria-selected', String(i === item));
    if (item) {
      this.input?.setAttribute('aria-activedescendant', item.id);
      this.reveal(item);
    } else {
      this.input?.removeAttribute('aria-activedescendant');
    }
  }

  /** Scrolls only the list, never the page, to keep `item` in view. */
  private reveal(item: HTMLElement): void {
    const list = this.list;
    if (!list) return;
    const top = item.offsetTop;
    const bottom = top + item.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight)
      list.scrollTop = bottom - list.clientHeight;
  }

  private move(delta: number): void {
    const visible = this.visible;
    if (!visible.length) return;
    const at = this.selected ? visible.indexOf(this.selected) : -1;
    const next =
      visible[(at + delta + visible.length) % visible.length] ?? null;
    this.select(next);
  }

  private run(item: HTMLElement | null): void {
    if (!item?.dataset.id) return;
    const go = this.dispatchEvent(
      new CustomEvent<CommandDetail>('uk-command', {
        bubbles: true,
        cancelable: true,
        detail: { id: item.dataset.id, item },
      })
    );
    if (go) this.close();
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (matches(event, 'arrowdown') || matches(event, 'ctrl+n')) {
      event.preventDefault();
      this.move(1);
    } else if (matches(event, 'arrowup') || matches(event, 'ctrl+p')) {
      event.preventDefault();
      this.move(-1);
    } else if (matches(event, 'enter')) {
      event.preventDefault();
      this.run(this.selected);
    } else if (matches(event, 'mod+/')) {
      event.preventDefault();
      this.close();
      this.dispatchEvent(new CustomEvent('uk-shortcuts', { bubbles: true }));
    }
  };

  private onClick = (event: Event): void => {
    const item = (event.target as Element).closest<HTMLElement>(
      '.uk-palette__item'
    );
    if (item) this.run(item);
  };

  /** The pointer only hovers (4% fill); selection follows it so Enter and click agree. */
  private onPointerMove = (event: PointerEvent): void => {
    const item = (event.target as Element).closest<HTMLElement>(
      '.uk-palette__item'
    );
    if (item && item !== this.selected) this.select(item);
  };

  private onGlobalKey = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || !matches(event, 'mod+k')) return;
    event.preventDefault();
    if (this.isOpen) this.close();
    else this.open();
  };
}

define('uk-command-palette', CommandPalette);

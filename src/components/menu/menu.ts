import { define, isTyping, nextId, whenParsed } from '../../core/dom';
import { openLayer } from '../../core/layer';
import { place } from '../../core/position';

export interface MenuSelectDetail {
  value: string;
  checked?: boolean;
}

const ITEMS =
  '[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"]';
const TYPEAHEAD_MS = 600;

/**
 * `<uk-menu>`: a trigger `[aria-haspopup="menu"]` and a `[role="menu"]` list.
 * Items are buttons with a menuitem role; `data-value` names them. Fires
 * `uk-select` `{value, checked?}` and closes on activation.
 */
export class Menu extends HTMLElement {
  private trigger: HTMLElement | null = null;
  private list: HTMLElement | null = null;
  private release: (() => void) | null = null;
  private search = '';
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  connectedCallback(): void {
    whenParsed(() => {
      this.trigger = this.querySelector<HTMLElement>('[aria-haspopup="menu"]');
      this.list = this.querySelector<HTMLElement>('[role="menu"]');
      const { trigger, list } = this;
      if (!trigger || !list) return;
      if (!list.id) list.id = nextId('uk-menu');
      trigger.setAttribute('aria-controls', list.id);
      trigger.setAttribute('aria-expanded', 'false');
      list.hidden = true;
      for (const item of this.items) item.tabIndex = -1;
      trigger.addEventListener('click', this.onTriggerClick);
      trigger.addEventListener('keydown', this.onTriggerKey);
      list.addEventListener('keydown', this.onListKey);
      list.addEventListener('click', this.onItemClick);
      list.addEventListener('pointermove', this.onPointerMove);
    });
  }

  disconnectedCallback(): void {
    this.trigger?.removeEventListener('click', this.onTriggerClick);
    this.trigger?.removeEventListener('keydown', this.onTriggerKey);
    this.stopWatching();
  }

  get isOpen(): boolean {
    return !!this.list && !this.list.hidden;
  }

  private get items(): HTMLElement[] {
    return [...(this.list?.querySelectorAll<HTMLElement>(ITEMS) ?? [])];
  }

  open(focus: 'first' | 'last' = 'first'): void {
    const { trigger, list } = this;
    if (!trigger || !list || this.isOpen) return;
    list.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    this.reposition();
    const items = this.items;
    this.focusItem(focus === 'last' ? items.at(-1) : items[0]);
    this.release = openLayer(() => this.close(true));
    window.addEventListener('resize', this.reposition);
    window.addEventListener('scroll', this.reposition, true);
    document.addEventListener('pointerdown', this.onOutside);
  }

  close(restoreFocus = false): void {
    const { trigger, list } = this;
    if (!trigger || !list || !this.isOpen) return;
    list.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    this.stopWatching();
    if (restoreFocus) trigger.focus();
  }

  private stopWatching(): void {
    this.release?.();
    this.release = null;
    window.removeEventListener('resize', this.reposition);
    window.removeEventListener('scroll', this.reposition, true);
    document.removeEventListener('pointerdown', this.onOutside);
  }

  private reposition = (): void => {
    if (this.trigger && this.list) place(this.trigger, this.list);
  };

  private onOutside = (event: Event): void => {
    if (!this.contains(event.target as Node)) this.close();
  };

  private focusItem(item: HTMLElement | undefined): void {
    if (!item) return;
    for (const other of this.items) other.tabIndex = other === item ? 0 : -1;
    item.focus();
  }

  private move(delta: number | 'first' | 'last'): void {
    const items = this.items;
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    let next: number;
    if (delta === 'first') next = 0;
    else if (delta === 'last') next = items.length - 1;
    else next = (at + delta + items.length) % items.length;
    this.focusItem(items[next]);
  }

  private onTriggerClick = (): void => {
    if (this.isOpen) this.close(true);
    else this.open('first');
  };

  private onTriggerKey = (event: KeyboardEvent): void => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.open('first');
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.open('last');
    }
  };

  private onListKey = (event: KeyboardEvent): void => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        return this.move(1);
      case 'ArrowUp':
        event.preventDefault();
        return this.move(-1);
      case 'Home':
        event.preventDefault();
        return this.move('first');
      case 'End':
        event.preventDefault();
        return this.move('last');
      case 'Tab':
        return this.close();
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const item = (event.target as HTMLElement).closest<HTMLElement>(ITEMS);
        if (item) this.activate(item);
        return;
      }
    }
    if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      if (!isTyping(event)) this.typeahead(event.key);
    }
  };

  private onItemClick = (event: Event): void => {
    const item = (event.target as HTMLElement).closest<HTMLElement>(ITEMS);
    if (item) this.activate(item);
  };

  private onPointerMove = (event: Event): void => {
    const item = (event.target as HTMLElement).closest<HTMLElement>(ITEMS);
    if (item && item !== document.activeElement) this.focusItem(item);
  };

  private typeahead(key: string): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.search += key.toLowerCase();
    this.searchTimer = setTimeout(() => {
      this.search = '';
    }, TYPEAHEAD_MS);
    const items = this.items;
    const at = items.indexOf(document.activeElement as HTMLElement);
    const repeated = [...this.search].every(c => c === this.search[0]);
    const needle = repeated ? (this.search[0] ?? '') : this.search;
    const from = repeated || this.search.length === 1 ? at + 1 : at;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[(from + i + items.length) % items.length];
      if (item && textOf(item).toLowerCase().startsWith(needle)) {
        this.focusItem(item);
        return;
      }
    }
  }

  private activate(item: HTMLElement): void {
    if (item.getAttribute('aria-disabled') === 'true') return;
    const role = item.getAttribute('role');
    const value = item.dataset.value ?? textOf(item);
    const detail: MenuSelectDetail = { value };
    if (role === 'menuitemcheckbox') {
      detail.checked = item.getAttribute('aria-checked') !== 'true';
      item.setAttribute('aria-checked', String(detail.checked));
    } else if (role === 'menuitemradio') {
      const group = item.parentElement;
      for (const other of group?.querySelectorAll('[role="menuitemradio"]') ??
        []) {
        other.setAttribute('aria-checked', String(other === item));
      }
      detail.checked = true;
    }
    this.close(true);
    this.dispatchEvent(
      new CustomEvent<MenuSelectDetail>('uk-select', { detail, bubbles: true })
    );
  }
}

function textOf(item: HTMLElement): string {
  const text = item.querySelector('.uk-menu__text') ?? item;
  return (text.textContent ?? '').trim();
}

define('uk-menu', Menu);

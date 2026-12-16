import { define, el, isTyping } from '../../core/dom';

export interface SelectDetail {
  path: string;
}

const TYPEAHEAD_MS = 600;

/**
 * `<uk-file-tree>` over a nested `<ul role="tree">`. Folders are
 * `li[role=treeitem][aria-expanded]` whose child `ul[role=group]` is `hidden`
 * when collapsed, so the markup reads right with no JS. Arrow keys, Home and
 * End move, Left and Right fold, Enter selects a file (or folds a folder) and
 * typing jumps by name. Fires `uk-select` with `{ path }` for files.
 */
export class FileTree extends HTMLElement {
  private typed = '';
  private typedTimer: ReturnType<typeof setTimeout> | null = null;

  connectedCallback(): void {
    for (const item of this.items) {
      item.tabIndex = -1;
      if (this.isFolder(item)) {
        const group = this.group(item);
        if (group) group.hidden = item.getAttribute('aria-expanded') !== 'true';
        this.ensureCount(item);
      }
    }
    const first =
      this.querySelector<HTMLElement>(
        '[role="treeitem"][aria-selected="true"]'
      ) ?? this.visible[0];
    if (first) first.tabIndex = 0;
    this.addEventListener('keydown', this.onKeyDown);
    this.addEventListener('click', this.onClick);
  }

  disconnectedCallback(): void {
    this.removeEventListener('keydown', this.onKeyDown);
    this.removeEventListener('click', this.onClick);
    if (this.typedTimer) clearTimeout(this.typedTimer);
    this.typedTimer = null;
  }

  get items(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('[role="treeitem"]')];
  }

  /** Items whose ancestors are all expanded, in reading order. */
  get visible(): HTMLElement[] {
    return this.items.filter(
      item => !item.parentElement?.closest('[role="group"][hidden]')
    );
  }

  get selected(): string | null {
    const item = this.querySelector<HTMLElement>(
      '[role="treeitem"][aria-selected="true"]'
    );
    return item?.dataset.path ?? null;
  }

  select(path: string): void {
    const item = this.items.find(i => i.dataset.path === path);
    if (item && !this.isFolder(item)) this.choose(item);
  }

  expand(path: string, open = true): void {
    const item = this.items.find(i => i.dataset.path === path);
    if (item && this.isFolder(item)) this.setOpen(item, open);
  }

  private isFolder(item: HTMLElement): boolean {
    return item.hasAttribute('aria-expanded');
  }

  private group(item: HTMLElement): HTMLElement | null {
    return item.querySelector<HTMLElement>(':scope > [role="group"]');
  }

  private nameOf(item: HTMLElement): string {
    return (
      item.querySelector(':scope > .uk-tree__row .uk-tree__name')
        ?.textContent ??
      item.dataset.path ??
      ''
    ).trim();
  }

  private ensureCount(folder: HTMLElement): void {
    const row = folder.querySelector(':scope > .uk-tree__row');
    if (!row || row.querySelector('.uk-tree__count')) return;
    const n = folder.querySelectorAll('[role="treeitem"][data-status]').length;
    if (n === 0) return;
    row.append(el('span', { class: 'uk-tree__count' }, `${n} changed`));
  }

  private setOpen(item: HTMLElement, open: boolean): void {
    item.setAttribute('aria-expanded', String(open));
    const group = this.group(item);
    if (group) group.hidden = !open;
  }

  private focusItem(item: HTMLElement | undefined): void {
    if (!item) return;
    for (const other of this.items) other.tabIndex = other === item ? 0 : -1;
    item.focus();
    item.scrollIntoView?.({ block: 'nearest' });
  }

  private choose(item: HTMLElement): void {
    for (const other of this.items) other.removeAttribute('aria-selected');
    item.setAttribute('aria-selected', 'true');
    this.focusItem(item);
    this.dispatchEvent(
      new CustomEvent<SelectDetail>('uk-select', {
        bubbles: true,
        detail: { path: item.dataset.path ?? this.nameOf(item) },
      })
    );
  }

  private activate(item: HTMLElement): void {
    if (this.isFolder(item)) {
      this.setOpen(item, item.getAttribute('aria-expanded') !== 'true');
      this.focusItem(item);
    } else {
      this.choose(item);
    }
  }

  private onClick = (event: MouseEvent): void => {
    const item = (event.target as HTMLElement).closest<HTMLElement>(
      '[role="treeitem"]'
    );
    if (item && this.contains(item)) this.activate(item);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const item = (event.target as HTMLElement).closest<HTMLElement>(
      '[role="treeitem"]'
    );
    if (!item) return;
    const visible = this.visible;
    const at = visible.indexOf(item);
    const folder = this.isFolder(item);
    const open = item.getAttribute('aria-expanded') === 'true';
    let handled = true;
    switch (event.key) {
      case 'ArrowDown':
        this.focusItem(visible[Math.min(at + 1, visible.length - 1)]);
        break;
      case 'ArrowUp':
        this.focusItem(visible[Math.max(at - 1, 0)]);
        break;
      case 'Home':
        this.focusItem(visible[0]);
        break;
      case 'End':
        this.focusItem(visible[visible.length - 1]);
        break;
      case 'ArrowRight':
        if (folder && !open) this.setOpen(item, true);
        else if (folder) this.focusItem(visible[at + 1]);
        break;
      case 'ArrowLeft':
        if (folder && open) this.setOpen(item, false);
        else
          this.focusItem(
            item.parentElement?.closest<HTMLElement>('[role="treeitem"]') ??
              undefined
          );
        break;
      case 'Enter':
      case ' ':
        this.activate(item);
        break;
      default:
        handled = this.typeahead(event, visible, at);
    }
    if (handled) event.preventDefault();
  };

  private typeahead(
    event: KeyboardEvent,
    visible: HTMLElement[],
    at: number
  ): boolean {
    if (event.key.length !== 1 || isTyping(event)) return false;
    this.typed += event.key.toLowerCase();
    if (this.typedTimer) clearTimeout(this.typedTimer);
    this.typedTimer = setTimeout(() => {
      this.typed = '';
    }, TYPEAHEAD_MS);
    const start = this.typed.length === 1 ? at + 1 : at;
    for (let i = 0; i < visible.length; i += 1) {
      const candidate = visible[(start + i) % visible.length] as HTMLElement;
      if (this.nameOf(candidate).toLowerCase().startsWith(this.typed)) {
        this.focusItem(candidate);
        break;
      }
    }
    return true;
  }
}

define('uk-file-tree', FileTree);

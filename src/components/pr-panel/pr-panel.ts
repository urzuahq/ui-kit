import '../pr-badge/pr-badge';

import { define, el, isTyping } from '../../core/dom';
import { matches } from '../../core/keys';

const CLEAR = new Set(['done', 'ready', 'merged']);

/**
 * `<uk-pr-panel class="uk-prpanel" auto-archive="4000">` with tabs, panels and
 * `.uk-check[data-blocking]` items. Merge stays disabled while any blocking
 * check isn't done. F fixes, mod+⇧M merges, mod+⇧A archives; after a merge
 * it archives itself when `auto-archive` is set.
 */
export class PrPanel extends HTMLElement {
  private blockedNote = el('p', {
    class: 'uk-prpanel__blocked',
    role: 'status',
  });
  private archiveTimer: ReturnType<typeof setTimeout> | null = null;
  private observer: MutationObserver | null = null;

  connectedCallback(): void {
    this.classList.add('uk-prpanel');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    const actions = this.querySelector('.uk-prpanel__actions');
    if (actions && !this.contains(this.blockedNote))
      actions.after(this.blockedNote);
    this.wireTabs();
    this.update();
    this.addEventListener('click', this.onClick);
    this.addEventListener('keydown', this.onKeyDown);
    this.observer = new MutationObserver(() => this.update());
    this.observer.observe(this, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-state', 'data-blocking'],
    });
  }

  disconnectedCallback(): void {
    this.removeEventListener('click', this.onClick);
    this.removeEventListener('keydown', this.onKeyDown);
    this.observer?.disconnect();
    if (this.archiveTimer) clearTimeout(this.archiveTimer);
  }

  /** Blocking checks that are not yet done. */
  get blockers(): HTMLElement[] {
    return [
      ...this.querySelectorAll<HTMLElement>('.uk-check[data-blocking]'),
    ].filter(c => !CLEAR.has(c.dataset.state ?? ''));
  }

  private button(action: string): HTMLButtonElement | null {
    return this.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
  }

  private update(): void {
    const merge = this.button('merge');
    const n = this.blockers.length;
    const merged = this.dataset.pr === 'merged';
    if (merge) merge.disabled = n > 0 || merged;
    this.blockedNote.hidden = n === 0 || merged;
    this.blockedNote.textContent = `Merge blocked by ${n} ${n === 1 ? 'check' : 'checks'}`;
  }

  private wireTabs(): void {
    const tabs = [...this.querySelectorAll<HTMLElement>('[role="tab"]')];
    for (const tab of tabs) {
      tab.classList.add('uk-tab');
      tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1;
    }
  }

  selectTab(tab: HTMLElement): void {
    for (const t of this.querySelectorAll<HTMLElement>('[role="tab"]')) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = this.querySelector<HTMLElement>(
        `#${t.getAttribute('aria-controls')}`
      );
      if (panel) panel.hidden = !on;
    }
    tab.focus();
  }

  private act(action: string): void {
    const button = this.button(action);
    if (!button || button.disabled) return;
    const go = this.dispatchEvent(
      new CustomEvent(`uk-${action}`, {
        bubbles: true,
        cancelable: true,
        detail: { panel: this },
      })
    );
    if (!go) return;
    if (action === 'merge') {
      this.dataset.pr = 'merged';
      this.querySelector('uk-pr-badge')?.setAttribute('state', 'merged');
      this.update();
      const delay = Number(this.getAttribute('auto-archive'));
      if (delay > 0)
        this.archiveTimer = setTimeout(() => this.act('archive'), delay);
    }
    if (action === 'archive') this.dataset.archived = '';
  }

  private onClick = (event: Event): void => {
    const target = event.target as Element;
    const tab = target.closest<HTMLElement>('[role="tab"]');
    if (tab) {
      this.selectTab(tab);
      return;
    }
    const action = target.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action) this.act(action);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    const tab = (event.target as Element).closest<HTMLElement>('[role="tab"]');
    if (tab && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
      const tabs = [...this.querySelectorAll<HTMLElement>('[role="tab"]')];
      const i = tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1);
      const next = tabs[(i + tabs.length) % tabs.length];
      if (next) this.selectTab(next);
      event.preventDefault();
      return;
    }
    if (isTyping(event)) return;
    if (matches(event, 'mod+shift+m')) this.act('merge');
    else if (matches(event, 'mod+shift+a')) this.act('archive');
    else if (matches(event, 'f')) this.act('fix');
    else return;
    event.preventDefault();
  };
}

define('uk-pr-panel', PrPanel);

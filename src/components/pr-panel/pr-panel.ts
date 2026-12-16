import '../pr-badge/pr-badge';

import { define, el, isTyping, nextId } from '../../core/dom';
import { matches } from '../../core/keys';
import type { PrState } from '../pr-badge/pr-badge';

const CLEAR = new Set(['done', 'ready', 'merged']);

const REVIEW_NOTE: Partial<Record<PrState, string>> = {
  approval: 'Needs your approval',
  changes: 'Changes requested',
};

export interface PrTabDetail {
  id: string;
  tab: HTMLElement;
}

export interface PrCheckDetail {
  id: string;
  state: string;
  check: HTMLElement;
}

/**
 * `<uk-pr-panel class="uk-prpanel" auto-archive="4000">` with tabs, panels and
 * `.uk-check[data-blocking]` items. Merge stays disabled while any blocking
 * check isn't done. F fixes, mod+⇧M merges, mod+⇧A archives; after a merge
 * it archives itself when `auto-archive` is set.
 *
 * `data-pr="approval"` (needs your approval) and `data-pr="changes"` (changes
 * requested) each show a text line under the actions.
 *
 * Tabs follow the ARIA tabs pattern: the `.uk-tabs` list, its `[role=tab]`s
 * and the `[role=tabpanel]`s get roles, ids, `aria-controls` and
 * `aria-labelledby`; Left/Right/Home/End move and select, and the other
 * panels are hidden. Fires `uk-tab` with `{ id, tab }`. A tab without
 * `aria-controls` controls the panel at the same index.
 *
 * Check rows (visible `.uk-check`) take a roving tabindex and `aria-current`.
 * J/K or Up/Down move while focus is on the panel or a row, and Enter or a
 * click fires `uk-check` with `{ id, state, check }` (`id` is `data-id`).
 */
export class PrPanel extends HTMLElement {
  private reviewNote = el('p', {
    class: 'uk-prpanel__review',
    role: 'status',
  });
  private currentCheck: HTMLElement | null = null;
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
      actions.after(this.reviewNote, this.blockedNote);
    this.wireTabs();
    this.update();
    this.syncChecks();
    this.addEventListener('click', this.onClick);
    this.addEventListener('keydown', this.onKeyDown);
    this.observer = new MutationObserver(() => this.update());
    this.observer.observe(this, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-state', 'data-blocking', 'data-pr'],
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
    const note = REVIEW_NOTE[this.dataset.pr as PrState];
    this.reviewNote.hidden = !note;
    this.reviewNote.textContent = note ?? '';
    this.blockedNote.hidden = n === 0 || merged;
    this.blockedNote.textContent = `Merge blocked by ${n} ${n === 1 ? 'check' : 'checks'}`;
  }

  private get tabs(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('[role="tab"]')];
  }

  private wireTabs(): void {
    const tabs = this.tabs;
    const panels = [...this.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
    for (const list of this.querySelectorAll('.uk-tabs'))
      if (!list.getAttribute('role')) list.setAttribute('role', 'tablist');
    tabs.forEach((tab, i) => {
      tab.classList.add('uk-tab');
      if (!tab.id) tab.id = nextId('uk-tab');
      const panel = this.panelOf(tab) ?? panels[i];
      if (!panel) return;
      if (!panel.id) panel.id = nextId('uk-tabpanel');
      tab.setAttribute('aria-controls', panel.id);
      if (!panel.getAttribute('aria-labelledby'))
        panel.setAttribute('aria-labelledby', tab.id);
    });
    const current =
      tabs.find(t => t.getAttribute('aria-selected') === 'true') ?? tabs[0];
    for (const tab of tabs) {
      const on = tab === current;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      const panel = this.panelOf(tab);
      if (panel) panel.hidden = !on;
    }
  }

  private panelOf(tab: HTMLElement): HTMLElement | null {
    const id = tab.getAttribute('aria-controls');
    return id ? this.querySelector<HTMLElement>(`[id="${id}"]`) : null;
  }

  selectTab(tab: HTMLElement, focus = true): void {
    for (const t of this.tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = this.panelOf(t);
      if (panel) panel.hidden = !on;
    }
    if (focus) tab.focus();
    this.syncChecks();
    this.dispatchEvent(
      new CustomEvent<PrTabDetail>('uk-tab', {
        bubbles: true,
        detail: { id: tab.getAttribute('aria-controls') ?? tab.id, tab },
      })
    );
  }

  /** Check rows in panels that are showing. */
  get checks(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('.uk-check')].filter(
      c => !c.closest('[hidden]')
    );
  }

  private syncChecks(): void {
    const checks = this.checks;
    for (const c of this.querySelectorAll<HTMLElement>('.uk-check')) {
      if (!checks.includes(c)) {
        c.removeAttribute('aria-current');
        c.tabIndex = -1;
      }
    }
    if (!this.currentCheck || !checks.includes(this.currentCheck))
      this.currentCheck = checks[0] ?? null;
    this.setCheck(this.currentCheck, false);
  }

  private setCheck(check: HTMLElement | null, focus: boolean): void {
    this.currentCheck = check;
    for (const c of this.checks) {
      const on = c === check;
      c.setAttribute('aria-current', String(on));
      c.tabIndex = on ? 0 : -1;
    }
    if (check && focus) check.focus();
  }

  private moveCheck(delta: number): void {
    const checks = this.checks;
    if (!checks.length) return;
    const i = this.currentCheck ? checks.indexOf(this.currentCheck) : -1;
    const next = Math.min(checks.length - 1, Math.max(0, i + delta));
    this.setCheck(checks[next] ?? null, true);
  }

  private openCheck(check: HTMLElement): void {
    this.dispatchEvent(
      new CustomEvent<PrCheckDetail>('uk-check', {
        bubbles: true,
        cancelable: true,
        detail: {
          id: check.dataset.id ?? '',
          state: check.dataset.state ?? '',
          check,
        },
      })
    );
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
      this.querySelector('uk-pr-badge, uk-pr')?.setAttribute('state', 'merged');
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
    const check = target.closest<HTMLElement>('.uk-check');
    if (check && !target.closest('a, button, input, select, textarea')) {
      this.setCheck(check, false);
      this.openCheck(check);
      return;
    }
    const action = target.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action) this.act(action);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    const target = event.target as Element;
    const tab = target.closest<HTMLElement>('[role="tab"]');
    if (tab) {
      const tabs = this.tabs;
      const at = tabs.indexOf(tab);
      let next = -1;
      if (event.key === 'ArrowRight') next = (at + 1) % tabs.length;
      else if (event.key === 'ArrowLeft')
        next = (at - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      if (next >= 0) {
        this.selectTab(tabs[next] as HTMLElement);
        event.preventDefault();
        return;
      }
    }
    if (isTyping(event)) return;
    const row = target.closest<HTMLElement>('.uk-check');
    if (target === this || row) {
      if (matches(event, 'j') || matches(event, 'arrowdown')) {
        this.moveCheck(1);
        event.preventDefault();
        return;
      }
      if (matches(event, 'k') || matches(event, 'arrowup')) {
        this.moveCheck(-1);
        event.preventDefault();
        return;
      }
      if (row && target === row && matches(event, 'enter') && !event.repeat) {
        this.openCheck(row);
        event.preventDefault();
        return;
      }
    }
    if (matches(event, 'mod+shift+m')) this.act('merge');
    else if (matches(event, 'mod+shift+a')) this.act('archive');
    else if (matches(event, 'f')) this.act('fix');
    else return;
    event.preventDefault();
  };
}

define('uk-pr-panel', PrPanel);

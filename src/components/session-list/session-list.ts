import '../state-label/state-label';
import '../status-glyph/status-glyph';
import '../undo-bar/undo-bar';

import { define, el, isTyping, nextId, whenParsed } from '../../core/dom';
import {
  bindingFor,
  digitOf,
  handleEscape,
  isApple,
  isComposing,
  pushEscape,
} from '../../core/keys';
import {
  optionLabel,
  optionsIn,
  pickedOptions,
  pickOption,
  prepareOptions,
  resetOptions,
} from '../../core/options';
import { formatAge, parseSince } from '../../core/time';
import { SECTIONS } from '../../states';
import { arm, disarm } from '../button/button';
import type { HoldButton } from '../hold-button/hold-button';
import type { UndoBar } from '../undo-bar/undo-bar';
import {
  countSessions,
  groupSessions,
  type SessionCounts,
  type SessionLike,
} from './group';

/** After any press the order holds still briefly, so rows don't move under the cursor. */
const FREEZE_MS = 1500;
const DOUBLE_PRESS_MS = 600;

export interface SessionRow extends SessionLike {
  el: HTMLElement;
}

/** Puts `nodes` in order before `ref`, moving only those out of place so focus survives. */
function placeInOrder(
  parent: Node,
  nodes: readonly Node[],
  ref: Node | null
): void {
  let next = ref;
  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    const node = nodes[i] as Node;
    if (node.parentNode !== parent || node.nextSibling !== next)
      parent.insertBefore(node, next);
    next = node;
  }
}

/** Whether a change adds, removes or alters a row, rather than something inside one. */
function touchesRows(change: MutationRecord): boolean {
  if (change.type === 'attributes')
    return (change.target as Element).classList.contains('uk-session');
  return [...change.addedNodes, ...change.removedNodes].some(
    node =>
      node instanceof Element &&
      (node.classList.contains('uk-session') ||
        node.querySelector('.uk-session') !== null)
  );
}

function isField(node: Element | null): boolean {
  return !!node?.matches(
    'input, textarea, select, [contenteditable=""], [contenteditable="true"]'
  );
}

export interface SessionEventDetail {
  id: string;
  row: HTMLElement;
  answer?: string;
}

/**
 * `<uk-session-list>` groups `.uk-session` rows into the fixed sections,
 * oldest waiting first in Needs you, and runs the inbox keyboard map.
 *
 * Events (bubbling, detail `{ id, row }`): uk-open, uk-answer (+ `answer`),
 * uk-clear, uk-remove, uk-archive, uk-merge, uk-to-back, uk-shortcuts,
 * uk-palette, uk-counts (detail: counts).
 *
 * A peek always has a Send button (one is added when server markup lacks it).
 * `data-send-on-pick` on the peek sends as soon as an option is picked. Send
 * or an option inside `<uk-hold-button>` only acts on a full hold; Enter in
 * the reply does not send while Send is a hold button. Every send waits out
 * the undo window. An option with `data-confirm` arms on the first press, by
 * pointer or number key, and is picked on the second.
 *
 * `compare` sets the order inside each section. Rows never move while focus is
 * in a field or in the open peek.
 */
export class SessionList extends HTMLElement {
  static observedAttributes = ['filter', 'density'];

  counts: SessionCounts = countSessions([]);
  private order: ((a: SessionRow, b: SessionRow) => number) | null = null;
  /** The rows as they stood before the page's first order, for going back to it. */
  private unordered: HTMLElement[] | null = null;
  private selectedId: string | null = null;
  private peekRow: HTMLElement | null = null;
  private closePeekLayer: (() => void) | null = null;
  private undo: UndoBar = el('uk-undo-bar' as 'div') as unknown as UndoBar;
  private observer: MutationObserver | null = null;
  private frozenUntil = 0;
  private regroupTimer: ReturnType<typeof setTimeout> | null = null;
  private lastBackspace = 0;
  private regroupWhenIdle = false;
  private sectionIds = new Map<string, string>();
  private empty: HTMLElement | null = null;

  connectedCallback(): void {
    this.classList.add('uk-session-list');
    this.setAttribute('role', 'listbox');
    if (!this.getAttribute('aria-label'))
      this.setAttribute('aria-label', 'Sessions');
    this.undo.classList.add('uk-session-list__undo');
    this.empty =
      this.querySelector<HTMLElement>(':scope > .uk-session-list__empty') ??
      el('p', { class: 'uk-session-list__empty', hidden: '' });
    this.empty.dataset.text ??= this.empty.textContent?.trim() ?? '';
    this.empty.setAttribute('role', 'status');
    this.append(this.empty, this.undo);
    this.addEventListener('keydown', this.onKeyDown);
    this.addEventListener('keyup', this.onKeyUp);
    this.addEventListener('click', this.onClick);
    this.addEventListener('uk-hold', this.onHold);
    this.addEventListener('focusout', this.onFocusOut);
    this.observer = new MutationObserver(changes => {
      if (changes.some(touchesRows)) this.scheduleRegroup();
    });
    whenParsed(() => this.regroup());
  }

  disconnectedCallback(): void {
    this.observer?.disconnect();
    this.removeEventListener('keydown', this.onKeyDown);
    this.removeEventListener('keyup', this.onKeyUp);
    this.removeEventListener('click', this.onClick);
    this.removeEventListener('uk-hold', this.onHold);
    this.removeEventListener('focusout', this.onFocusOut);
    this.closePeekLayer?.();
  }

  attributeChangedCallback(name: string): void {
    if (!this.isConnected) return;
    if (name === 'density') {
      const density = this.getAttribute('density');
      if (density) this.dataset.density = density;
      else delete this.dataset.density;
    }
    this.applyFilter();
    if (name !== 'filter') return;
    if (!this.selectedId)
      this.select(this.visibleRows()[0]?.dataset.id ?? null, false);
    this.numberRows();
  }

  /** Orders rows inside each section; null for the built-in order. */
  get compare(): ((a: SessionRow, b: SessionRow) => number) | null {
    return this.order;
  }

  set compare(order: ((a: SessionRow, b: SessionRow) => number) | null) {
    if (order && !this.order) this.unordered ??= this.rowEls();
    this.order = order;
    if (!this.isConnected || !this.observer) return;
    if (this.busyAt(document.activeElement)) this.regroupWhenIdle = true;
    else this.regroup();
  }

  /** The selected row's id. */
  get selected(): string | null {
    return this.selectedId;
  }

  select(id: string | null, focus = true): void {
    this.selectedId = id;
    for (const row of this.rowEls()) {
      const on = row.dataset.id === id;
      row.setAttribute('aria-selected', String(on));
      row.tabIndex = on ? 0 : -1;
      if (on && focus) {
        row.focus({ preventScroll: true });
        row.scrollIntoView?.({ block: 'nearest' });
      }
    }
    if (this.peekRow && id && this.peekRow.dataset.id !== id) {
      const target = this.rowById(id);
      if (target) this.openPeek(target);
    }
  }

  /** Rows in visual order, skipping hidden ones. */
  visibleRows(): HTMLElement[] {
    return this.rowEls().filter(row => {
      if (row.hidden) return false;
      const section = row.closest<HTMLElement>('.uk-section');
      if (!section) return true;
      if (this.hasAttribute('filter') && !section.hasAttribute('data-match'))
        return false;
      return (
        section.dataset.section !== 'more' ||
        section.hasAttribute('data-expanded')
      );
    });
  }

  regroup(): void {
    this.observer?.disconnect();
    try {
      this.arrange();
    } finally {
      // The page's `compare` may throw; later changes must still be seen.
      this.observer?.observe(this, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-state', 'data-since', 'data-pinned', 'hidden'],
      });
    }
  }

  private arrange(): void {
    const active = this.contains(document.activeElement)
      ? (document.activeElement as HTMLElement)
      : null;
    const caret =
      active instanceof HTMLTextAreaElement ||
      active instanceof HTMLInputElement
        ? [active.selectionStart, active.selectionEnd]
        : null;
    const rows = this.readRows();
    if (!this.order && this.unordered) {
      const at = new Map(this.unordered.map((row, i) => [row, i]));
      const place = (row: SessionRow): number => at.get(row.el) ?? at.size;
      rows.sort((a, b) => place(a) - place(b));
      this.unordered = null;
    }
    const groups = groupSessions(rows, this.order);
    const sections = groups.map(group => {
      const section = this.sectionFor(
        group.id,
        group.label,
        group.items.length
      );
      const body = section.querySelector('.uk-section__rows') as HTMLElement;
      placeInOrder(
        body,
        group.items.map(r => r.el),
        null
      );
      return section;
    });
    placeInOrder(this, sections, this.empty);
    // Sections left over hold only dismissed rows waiting out their undo window.
    for (const stale of this.querySelectorAll<HTMLElement>(
      ':scope > .uk-section'
    )) {
      if (sections.includes(stale)) continue;
      if (stale.querySelector('.uk-session')) stale.hidden = true;
      else stale.remove();
    }
    if (active?.isConnected && document.activeElement !== active) {
      active.focus({ preventScroll: true });
      if (
        caret &&
        (active instanceof HTMLTextAreaElement ||
          active instanceof HTMLInputElement)
      )
        active.setSelectionRange(caret[0] ?? null, caret[1] ?? null);
    }
    rows.forEach((row, i) => this.syncRow(row, i));
    this.numberRows();

    if (!this.selectedId || !this.rowById(this.selectedId)) {
      this.selectedId = this.visibleRows()[0]?.dataset.id ?? null;
    }
    this.select(this.selectedId, false);
    this.applyFilter();

    this.counts = countSessions(rows);
    this.dispatchEvent(
      new CustomEvent('uk-counts', { bubbles: true, detail: this.counts })
    );
  }

  private scheduleRegroup(): void {
    if (this.regroupTimer) return;
    const wait = Math.max(0, this.frozenUntil - Date.now());
    this.regroupTimer = setTimeout(() => {
      this.regroupTimer = null;
      if (Date.now() < this.frozenUntil) {
        this.scheduleRegroup();
        return;
      }
      // Never move rows under someone typing or answering; regroup when they leave.
      if (this.busyAt(document.activeElement)) {
        this.regroupWhenIdle = true;
        return;
      }
      this.regroup();
    }, wait);
  }

  /** Whether focus at `node` is in one of the list's fields or in the open peek. */
  private busyAt(node: Element | null): boolean {
    if (!node || !this.contains(node)) return false;
    return isField(node) || !!node.closest('.uk-peek');
  }

  private freeze(): void {
    this.frozenUntil = Date.now() + FREEZE_MS;
  }

  private rowEls(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('.uk-session')];
  }

  private rowById(id: string): HTMLElement | null {
    return this.rowEls().find(r => r.dataset.id === id) ?? null;
  }

  private readRows(): SessionRow[] {
    const now = Date.now();
    return this.rowEls()
      .filter(row => !row.hidden)
      .map(row => {
        if (!row.dataset.id) row.dataset.id = nextId('uk-session');
        const raw = row.dataset.since;
        // Pin relative times ("-90") to an instant, so the age keeps growing.
        if (raw && /^-\d/.test(raw)) {
          row.dataset.since = String(parseSince(raw, now));
        }
        return {
          id: row.dataset.id,
          state: row.dataset.state ?? 'idle',
          since: parseSince(row.dataset.since, now),
          pinned: row.hasAttribute('data-pinned'),
          el: row,
        };
      });
  }

  private sectionFor(id: string, label: string, count: number): HTMLElement {
    const existing = this.querySelector<HTMLElement>(
      `:scope > .uk-section[data-section="${id}"]`
    );
    const section =
      existing ?? el('section', { class: 'uk-section', 'data-section': id });
    section.hidden = false;
    let headerId = this.sectionIds.get(id);
    if (!headerId) {
      headerId = nextId('uk-section');
      this.sectionIds.set(id, headerId);
    }
    section.setAttribute('role', 'group');
    section.setAttribute('aria-labelledby', headerId);
    // Update in place: replacing the rows container would blur a focused row.
    let header = section.querySelector<HTMLElement>(
      ':scope > .uk-section__header'
    );
    if (!header) {
      header = el(
        'h3',
        { class: 'uk-section__header' },
        el('span', {}),
        el('span', { class: 'uk-section__count' })
      );
      section.prepend(header);
    }
    header.id = headerId;
    const [name, tally] = header.children;
    if (name && name.textContent !== label) name.textContent = label;
    if (tally && tally.textContent !== String(count))
      tally.textContent = String(count);
    let rows = section.querySelector<HTMLElement>(':scope > .uk-section__rows');
    if (!rows) {
      rows = el('div', { class: 'uk-section__rows' });
      header.after(rows);
    }
    if (id === 'more') {
      const expanded = section.hasAttribute('data-expanded');
      let toggle = section.querySelector<HTMLElement>(
        ':scope > .uk-section__more'
      );
      if (!toggle) {
        toggle = el('button', {
          class: 'uk-btn uk-btn--quiet uk-section__more',
          type: 'button',
          'data-action': 'toggle-more',
        });
        section.append(toggle);
      }
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.textContent = expanded ? 'Show less' : `… ${count} more`;
    }
    return section;
  }

  private syncRow(row: SessionRow, _index: number): void {
    const { el: node, state } = row;
    node.setAttribute('role', 'option');
    if (!node.hasAttribute('aria-selected'))
      node.setAttribute('aria-selected', 'false');
    for (const target of node.querySelectorAll<HTMLElement>(
      '.uk-session__glyph, .uk-session__state'
    )) {
      if (target.getAttribute('state') !== state)
        target.setAttribute('state', state);
      if (target.classList.contains('uk-glyph')) target.dataset.state = state;
      if (
        target.classList.contains('uk-session__state') &&
        node.dataset.since
      ) {
        if (target.getAttribute('since') !== node.dataset.since) {
          target.setAttribute('since', node.dataset.since);
        }
      }
    }
    let more = node.querySelector<HTMLElement>('.uk-session__more');
    if (!more) {
      more = el(
        'button',
        {
          class: 'uk-session__more',
          type: 'button',
          tabindex: '-1',
          'aria-label': 'More actions',
          'data-action': 'more',
        },
        '⋯'
      );
      const peek = node.querySelector('.uk-peek');
      node.insertBefore(more, peek);
    }
  }

  private numberRows(): void {
    for (const hint of this.querySelectorAll('.uk-session__digit'))
      hint.remove();
    const mod = isApple() ? '⌘' : 'Ctrl+';
    this.visibleRows()
      .slice(0, 9)
      .forEach((row, i) => {
        row.prepend(
          el(
            'kbd',
            { class: 'uk-kbd uk-session__digit', 'aria-hidden': 'true' },
            `${mod}${i + 1}`
          )
        );
      });
  }

  private applyFilter(): void {
    const filter = this.getAttribute('filter');
    if (filter) this.dataset.filtered = '';
    else delete this.dataset.filtered;
    for (const section of this.querySelectorAll<HTMLElement>(
      ':scope > .uk-section'
    )) {
      if (!filter || section.dataset.section === filter)
        section.dataset.match = '';
      else delete section.dataset.match;
    }
    this.updateEmpty(filter);
    const selected = this.selectedId ? this.rowById(this.selectedId) : null;
    if (filter && selected && !this.visibleRows().includes(selected)) {
      this.select(this.visibleRows()[0]?.dataset.id ?? null, false);
    }
  }

  private updateEmpty(filter: string | null): void {
    const empty = this.empty;
    if (!empty) return;
    const shown = [
      ...this.querySelectorAll<HTMLElement>(':scope > .uk-section'),
    ].some(s => !s.hidden && (!filter || s.hasAttribute('data-match')));
    empty.hidden = shown;
    if (shown || empty.dataset.text) return;
    const label = SECTIONS.find(s => s.id === filter)?.label;
    empty.textContent = label ? `Nothing in ${label}` : 'No sessions';
  }

  private move(delta: number): void {
    const rows = this.visibleRows();
    if (!rows.length) return;
    const current = rows.findIndex(r => r.dataset.id === this.selectedId);
    const next = rows[Math.min(rows.length - 1, Math.max(0, current + delta))];
    if (next?.dataset.id) this.select(next.dataset.id);
  }

  private emit(
    type: string,
    row: HTMLElement,
    extra: Partial<SessionEventDetail> = {}
  ): boolean {
    return this.dispatchEvent(
      new CustomEvent<SessionEventDetail>(type, {
        bubbles: true,
        cancelable: true,
        detail: { id: row.dataset.id ?? '', row, ...extra },
      })
    );
  }

  private titleOf(row: HTMLElement): string {
    return (
      row.querySelector('.uk-session__title')?.textContent?.trim() ?? 'session'
    );
  }

  /** Hides a row behind an undo window, then removes it unless undone. */
  private dismiss(row: HTMLElement, verb: string): void {
    const rows = this.visibleRows();
    const index = rows.indexOf(row);
    if (this.peekRow === row) this.closePeek();
    row.hidden = true;
    const next = rows[index + 1] ?? rows[index - 1];
    this.select(next?.dataset.id ?? null);
    this.undo.start({
      message: el('span', {}, el('strong', {}, verb), ` ${this.titleOf(row)}`),
      onUndo: () => {
        row.hidden = false;
        this.select(row.dataset.id ?? null);
      },
      onCommit: () => row.remove(),
    });
  }

  // Peek

  private peekFor(row: HTMLElement): HTMLElement {
    let peek = row.querySelector<HTMLElement>('.uk-peek');
    if (!peek) {
      const summary =
        row.querySelector('.uk-session__summary')?.textContent?.trim() ?? '';
      peek = el(
        'div',
        { class: 'uk-peek', hidden: '' },
        el('p', { class: 'uk-peek__question' }, summary),
        el('textarea', { class: 'uk-reply', rows: '2', placeholder: 'Reply…' }),
        el(
          'div',
          { class: 'uk-peek__actions' },
          el(
            'button',
            {
              class: 'uk-btn uk-btn--primary',
              type: 'button',
              'data-action': 'send',
            },
            'Send ',
            el('kbd', { class: 'uk-kbd' }, '↵')
          )
        )
      );
      row.append(peek);
    }
    this.ensureSend(peek);
    prepareOptions(peek);
    const meta = peek.querySelector('.uk-peek__waiting');
    const since = parseSince(row.dataset.since);
    if (meta && since)
      meta.textContent = `waiting ${formatAge(Date.now() - since)}`;
    return peek;
  }

  private ensureSend(peek: HTMLElement): void {
    if (peek.querySelector('[data-action="send"]')) return;
    if (peek.hasAttribute('data-send-on-pick') && !this.replyOf(peek)) return;
    let actions = peek.querySelector<HTMLElement>('.uk-peek__actions');
    if (!actions) {
      actions = el('div', { class: 'uk-peek__actions' });
      peek.append(actions);
    }
    actions.append(
      el(
        'button',
        {
          class: 'uk-btn uk-btn--primary',
          type: 'button',
          'data-action': 'send',
        },
        'Send ',
        el('kbd', { class: 'uk-kbd' }, '↵')
      )
    );
  }

  private openPeek(row: HTMLElement): void {
    if (this.peekRow && this.peekRow !== row) {
      this.peekFor(this.peekRow).hidden = true;
      delete this.peekRow.dataset.peek;
    }
    const peek = this.peekFor(row);
    peek.hidden = false;
    row.dataset.peek = '';
    row.setAttribute('aria-expanded', 'true');
    this.peekRow = row;
    if (!this.closePeekLayer) {
      this.closePeekLayer = pushEscape(() => {
        this.closePeek();
        return true;
      });
    }
  }

  closePeek(): void {
    this.disarmOptions();
    if (this.peekRow) {
      this.peekFor(this.peekRow).hidden = true;
      delete this.peekRow.dataset.peek;
      this.peekRow.setAttribute('aria-expanded', 'false');
      const row = this.peekRow;
      this.peekRow = null;
      if (
        this.contains(document.activeElement) &&
        document.activeElement !== row
      ) {
        row.focus();
      }
    }
    this.closePeekLayer?.();
    this.closePeekLayer = null;
  }

  private replyOf(peek: HTMLElement): HTMLTextAreaElement | null {
    return peek.querySelector('textarea.uk-reply');
  }

  private send(row: HTMLElement, held = false): void {
    const peek = this.peekFor(row);
    if (peek.hasAttribute('data-answered')) return;
    if (
      !held &&
      peek.querySelector('[data-action="send"]')?.closest('uk-hold-button')
    )
      return;
    // An armed option shows its question, not its answer.
    this.disarmOptions();
    const reply = this.replyOf(peek);
    const answer =
      reply?.value.trim() ||
      pickedOptions(peek)
        .map(o => optionLabel(o))
        .join(', ');
    if (!answer) {
      reply?.focus();
      return;
    }
    peek.dataset.answered = '';
    const previousState = row.dataset.state;
    this.closePeek();
    row.focus();
    this.undo.start({
      message: el(
        'span',
        {},
        el('strong', {}, 'Answer sent'),
        ` to ${this.titleOf(row)}`
      ),
      onUndo: () => {
        delete peek.dataset.answered;
        if (previousState) row.dataset.state = previousState;
        this.openPeek(row);
      },
      onCommit: () => {
        delete peek.dataset.answered;
        if (reply) reply.value = '';
        resetOptions(peek);
        this.emit('uk-answer', row, { answer });
      },
    });
  }

  private disarmOptions(): void {
    if (!this.peekRow) return;
    for (const option of optionsIn(this.peekRow)) disarm(option);
  }

  /**
   * Arms a `data-confirm` option on its first key press, as a first click does.
   * Returns false when the press should pick; a held key is still one press.
   */
  private armOption(index: number, repeat: boolean): boolean {
    if (!this.peekRow) return false;
    const option = optionsIn(this.peekFor(this.peekRow))[index];
    if (!option?.hasAttribute('data-confirm')) return false;
    if (option.closest('uk-hold-button')) return false;
    if (repeat) return true;
    if (option.dataset.state === 'armed') {
      disarm(option);
      return false;
    }
    arm(option, option.dataset.confirm || 'Press again');
    return true;
  }

  private pickInPeek(index: number, held = false): boolean {
    const row = this.peekRow;
    if (!row) return false;
    const peek = this.peekFor(row);
    const option = optionsIn(peek)[index];
    if (!option) return false;
    if (!held && option.closest('uk-hold-button')) return false;
    const picked = pickOption(peek, index);
    const reply = this.replyOf(peek);
    if (picked && reply) reply.value = optionLabel(picked);
    if (picked && peek.hasAttribute('data-send-on-pick')) this.send(row, true);
    return true;
  }

  // Input

  private onClick = (event: MouseEvent): void => {
    const target = event.target as Element;
    const action = target.closest<HTMLElement>('[data-action]');
    const row = target.closest<HTMLElement>('.uk-session');
    this.freeze();
    if (action?.dataset.action === 'toggle-more') {
      const section = action.closest<HTMLElement>('.uk-section');
      if (section) {
        section.toggleAttribute('data-expanded');
        this.regroup();
      }
      return;
    }
    if (row?.dataset.id && row.dataset.id !== this.selectedId)
      this.select(row.dataset.id);
    if (!row) return;
    const option = target.closest<HTMLElement>('.uk-option');
    if (option && this.peekRow === row) {
      this.pickInPeek(optionsIn(this.peekFor(row)).indexOf(option));
      return;
    }
    if (action?.dataset.action === 'send') this.send(row);
    else if (action?.dataset.action === 'more') this.emit('uk-more', row);
  };

  private onHold = (event: Event): void => {
    const hold = event.target as Element;
    const row = hold.closest<HTMLElement>('.uk-session');
    if (!row || this.peekRow !== row || !hold.closest('.uk-peek')) return;
    const option = hold.querySelector<HTMLElement>('.uk-option');
    if (option) {
      this.pickInPeek(optionsIn(this.peekFor(row)).indexOf(option), true);
      if (!this.peekFor(row).hasAttribute('data-send-on-pick'))
        (hold as Partial<HoldButton>).reset?.();
    } else if (hold.querySelector('[data-action="send"]')) {
      this.send(row, true);
      (hold as Partial<HoldButton>).reset?.();
    }
  };

  private onFocusOut = (event: FocusEvent): void => {
    if (!this.contains(event.relatedTarget as Node)) delete this.dataset.hints;
    if (!this.peekRow?.contains(event.relatedTarget as Node | null))
      this.disarmOptions();
    if (
      this.regroupWhenIdle &&
      !this.busyAt(event.relatedTarget as Element | null)
    ) {
      this.regroupWhenIdle = false;
      this.scheduleRegroup();
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (event.key === 'Meta' || event.key === 'Control')
      delete this.dataset.hints;
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    const apple = isApple();
    if (event.key === (apple ? 'Meta' : 'Control')) {
      this.dataset.hints = '';
      return;
    }
    const row = this.selectedId ? this.rowById(this.selectedId) : null;
    const typing = isTyping(event);
    const handled = (): void => {
      event.preventDefault();
      this.freeze();
    };

    if (event.key === 'Escape') {
      if (handleEscape()) return handled();
      if (this.selectedId) {
        this.select(null, false);
        return handled();
      }
      return;
    }

    if (typing) {
      if (
        event.key === 'Enter' &&
        !event.shiftKey &&
        !isComposing(event) &&
        row &&
        this.peekRow === row
      ) {
        this.send(row);
        handled();
      }
      return;
    }

    const jump = digitOf(event, true, apple);
    if (jump) {
      const target = this.visibleRows()[jump - 1];
      if (target?.dataset.id) this.select(target.dataset.id);
      return handled();
    }
    const digit = digitOf(event, false, apple);
    if (digit) {
      if (this.armOption(digit - 1, event.repeat) || this.pickInPeek(digit - 1))
        handled();
      return;
    }

    const binding = bindingFor(event, apple);
    if (binding?.id !== 'remove') this.lastBackspace = 0;
    switch (binding?.id) {
      case 'next':
        this.move(1);
        return handled();
      case 'prev':
        this.move(-1);
        return handled();
      case 'peek':
        if (!row) return;
        if (this.peekRow === row) this.closePeek();
        else this.openPeek(row);
        return handled();
      case 'confirm':
        if (!row) return;
        if (this.peekRow === row) this.send(row);
        else this.emit('uk-open', row);
        return handled();
      case 'clear':
        if (row && this.emit('uk-clear', row)) this.dismiss(row, 'Cleared');
        return handled();
      case 'remove': {
        if (!row) return;
        const now = Date.now();
        if (now - this.lastBackspace < DOUBLE_PRESS_MS) {
          this.lastBackspace = 0;
          if (this.emit('uk-remove', row)) this.dismiss(row, 'Removed');
        } else {
          this.lastBackspace = now;
        }
        return handled();
      }
      case 'archive':
        if (row && this.emit('uk-archive', row)) this.dismiss(row, 'Archived');
        return handled();
      case 'merge':
        if (row) this.emit('uk-merge', row);
        return handled();
      case 'latest-needs': {
        const needs = this.readRows().filter(r =>
          r.el.closest('[data-section="needs"]')
        );
        const latest = needs.sort((a, b) => (b.since ?? 0) - (a.since ?? 0))[0];
        if (latest) this.select(latest.id);
        return handled();
      }
      case 'to-back':
        if (!row) return;
        row.dataset.since = String(Date.now());
        this.emit('uk-to-back', row);
        return handled();
      case 'shortcuts':
        this.emit('uk-shortcuts', row ?? this);
        return handled();
      case 'palette':
        this.emit('uk-palette', row ?? this);
        return handled();
      default:
        return;
    }
  };
}

define('uk-session-list', SessionList);

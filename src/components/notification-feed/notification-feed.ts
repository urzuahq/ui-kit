import { define, isTyping } from '../../core/dom';
import { comboLabel, digitOf, matches } from '../../core/keys';

export type Delivery = 'queued' | 'delivered' | 'read' | 'failed';

export const DELIVERY_LABEL: Record<Delivery, string> = {
  queued: 'Queued',
  delivered: 'Delivered',
  read: 'Read',
  failed: 'Not sent',
};

export interface NoteDetail {
  id: string;
  note: HTMLElement;
}

/**
 * `<uk-notification-feed [global]>` around a `.uk-feed` list of
 * `.uk-note[data-id]` items. Unread items carry `data-unread`. Click or
 * mod+1–9 opens one (`uk-open`) and marks it read; `[data-mark-all]` marks
 * all read. Fires `uk-unread` with the count whenever it changes. mod+digit
 * works while focus is inside, or anywhere with `global`.
 */
export class NotificationFeed extends HTMLElement {
  private lastUnread = -1;

  connectedCallback(): void {
    this.refresh();
    this.addEventListener('click', this.onClick);
    this.addEventListener('keydown', this.onLocalKey);
    const target = this.hasAttribute('global') ? document : this;
    target.addEventListener('keydown', this.onKeyDown as EventListener);
    document.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.hideHints);
  }

  disconnectedCallback(): void {
    this.removeEventListener('click', this.onClick);
    this.removeEventListener('keydown', this.onLocalKey);
    document.removeEventListener('keydown', this.onKeyDown as EventListener);
    this.removeEventListener('keydown', this.onKeyDown as EventListener);
    document.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.hideHints);
  }

  get notes(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('.uk-note')];
  }

  get unread(): number {
    return this.notes.filter(n => n.hasAttribute('data-unread')).length;
  }

  /** Re-labels hints and the unread count after notes are added or removed. */
  refresh(): void {
    this.notes.forEach((note, i) => {
      if (!note.hasAttribute('tabindex')) note.tabIndex = 0;
      const hint = note.querySelector('.uk-note__hint');
      if (hint) hint.textContent = i < 9 ? comboLabel(`mod+${i + 1}`) : '';
      this.labelNote(note);
    });
    for (const d of this.querySelectorAll<HTMLElement>(
      '.uk-delivery[data-delivery]'
    )) {
      d.textContent =
        DELIVERY_LABEL[d.dataset.delivery as Delivery] ?? d.textContent;
    }
    this.emitUnread();
  }

  markRead(note: HTMLElement): void {
    if (!note.hasAttribute('data-unread')) return;
    note.removeAttribute('data-unread');
    this.labelNote(note);
    this.emitUnread();
  }

  markAllRead(): void {
    for (const note of this.notes) {
      note.removeAttribute('data-unread');
      this.labelNote(note);
    }
    this.emitUnread();
  }

  /** Moves a reply along Queued → Delivered → Read. */
  setDelivery(id: string, state: Delivery): void {
    const d = this.querySelector<HTMLElement>(
      `.uk-note[data-id="${CSS.escape(id)}"] .uk-delivery`
    );
    if (!d) return;
    d.dataset.delivery = state;
    d.textContent = DELIVERY_LABEL[state];
  }

  open(note: HTMLElement | undefined): void {
    if (!note?.dataset.id) return;
    this.markRead(note);
    this.dispatchEvent(
      new CustomEvent<NoteDetail>('uk-open', {
        bubbles: true,
        detail: { id: note.dataset.id, note },
      })
    );
  }

  private labelNote(note: HTMLElement): void {
    const unread = note.hasAttribute('data-unread');
    const title =
      note.querySelector('.uk-note__title')?.textContent?.trim() ?? '';
    note.setAttribute('aria-label', `${unread ? 'Unread. ' : ''}${title}`);
  }

  private emitUnread(): void {
    const count = this.unread;
    if (count === this.lastUnread) return;
    this.lastUnread = count;
    this.dataset.unreadTotal = String(count);
    for (const n of this.querySelectorAll('[data-unread-count]'))
      n.textContent = String(count);
    this.dispatchEvent(
      new CustomEvent('uk-unread', { bubbles: true, detail: { count } })
    );
  }

  private onClick = (event: Event): void => {
    const target = event.target as Element;
    if (target.closest('[data-mark-all]')) {
      this.markAllRead();
      return;
    }
    const note = target.closest<HTMLElement>('.uk-note');
    if (note && !target.closest('a, button')) this.open(note);
  };

  private onLocalKey = (event: KeyboardEvent): void => {
    const note = (event.target as Element).closest<HTMLElement>('.uk-note');
    if (!note || event.target !== note || isTyping(event)) return;
    if (matches(event, 'enter')) {
      event.preventDefault();
      this.open(note);
    }
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Meta' || event.key === 'Control') {
      this.dataset.hints = '';
      return;
    }
    if (event.defaultPrevented) return;
    const digit = digitOf(event, true);
    if (digit == null) return;
    const note = this.notes[digit - 1];
    if (!note) return;
    event.preventDefault();
    this.open(note);
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (event.key === 'Meta' || event.key === 'Control') this.hideHints();
  };

  private hideHints = (): void => {
    delete this.dataset.hints;
  };
}

define('uk-notification-feed', NotificationFeed);

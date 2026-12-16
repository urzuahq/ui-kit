import { define, el, isTyping } from '../../core/dom';
import { matches } from '../../core/keys';

export type ReviewAction = 'walk' | 'fix' | 'open';

export interface ReviewDetail {
  action: ReviewAction;
  id: string;
  card: HTMLElement;
}

const CARD = '.uk-review, uk-review';

const KEYS: [string, ReviewAction][] = [
  ['w', 'walk'],
  ['f', 'fix'],
  ['enter', 'open'],
];

/**
 * `<uk-review-queue>` around `<uk-review>` (or `.uk-review`) cards: one queue of finished work
 * across agents. J/K move, W walks through, F applies fixes, Enter opens the PR.
 * Fires `uk-review` with `{ action, id, card }`.
 */
export class ReviewQueue extends HTMLElement {
  private current: HTMLElement | null = null;
  private count = el('span', { class: 'uk-review-queue__count' });

  connectedCallback(): void {
    this.classList.add('uk-review-queue');
    if (!this.getAttribute('role')) this.setAttribute('role', 'feed');
    if (!this.getAttribute('aria-label'))
      this.setAttribute('aria-label', 'Review queue');
    const head = this.querySelector('.uk-review-queue__head');
    if (head && !head.contains(this.count)) head.append(this.count);
    for (const card of this.cards()) {
      card.tabIndex = -1;
      card.setAttribute('role', 'article');
    }
    this.setCurrent(this.cards()[0] ?? null, false);
    this.updateCount();
    this.addEventListener('keydown', this.onKeyDown);
    this.addEventListener('click', this.onClick);
    this.addEventListener('focusin', this.onFocusIn);
  }

  disconnectedCallback(): void {
    this.removeEventListener('keydown', this.onKeyDown);
    this.removeEventListener('click', this.onClick);
    this.removeEventListener('focusin', this.onFocusIn);
  }

  cards(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>(CARD)];
  }

  private updateCount(): void {
    const open = this.cards().filter(c => !c.hasAttribute('data-done'));
    const agents = new Set(open.map(c => c.dataset.agent).filter(Boolean));
    this.count.textContent = `${open.length} to review${agents.size ? ` · ${agents.size} agent${agents.size === 1 ? '' : 's'}` : ''}`;
  }

  private setCurrent(card: HTMLElement | null, focus = true): void {
    for (const c of this.cards()) {
      const on = c === card;
      c.setAttribute('aria-current', String(on));
      c.tabIndex = on ? 0 : -1;
    }
    this.current = card;
    if (card && focus) card.focus();
  }

  private move(delta: number): void {
    const cards = this.cards();
    const i = this.current ? cards.indexOf(this.current) : -1;
    this.setCurrent(
      cards[Math.min(cards.length - 1, Math.max(0, i + delta))] ?? null
    );
  }

  private act(card: HTMLElement, action: ReviewAction): void {
    if (!card.querySelector(`[data-action="${action}"]`)) return;
    const go = this.dispatchEvent(
      new CustomEvent<ReviewDetail>('uk-review', {
        bubbles: true,
        cancelable: true,
        detail: { action, id: card.dataset.id ?? '', card },
      })
    );
    if (go && action === 'open') {
      card.dataset.done = '';
      this.updateCount();
    }
  }

  private onFocusIn = (event: FocusEvent): void => {
    const card = (event.target as Element).closest<HTMLElement>(CARD);
    if (card && card !== this.current) this.setCurrent(card, false);
  };

  private onClick = (event: Event): void => {
    const button = (event.target as Element).closest<HTMLElement>(
      '[data-action]'
    );
    const card = button?.closest<HTMLElement>(CARD);
    if (button && card) this.act(card, button.dataset.action as ReviewAction);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || isTyping(event)) return;
    if ((event.target as Element).closest('button')) return;
    if (matches(event, 'j') || matches(event, 'arrowdown')) {
      this.move(1);
      event.preventDefault();
      return;
    }
    if (matches(event, 'k') || matches(event, 'arrowup')) {
      this.move(-1);
      event.preventDefault();
      return;
    }
    if (!this.current) return;
    for (const [combo, action] of KEYS) {
      if (matches(event, combo)) {
        this.act(this.current, action);
        event.preventDefault();
        return;
      }
    }
  };
}

/** `<uk-review data-id data-agent>`: one card; the queue makes it navigable. */
export class Review extends HTMLElement {
  connectedCallback(): void {
    this.classList.add('uk-review');
    if (!this.hasAttribute('role')) this.setAttribute('role', 'article');
    if (!this.hasAttribute('tabindex')) this.tabIndex = -1;
  }
}

define('uk-review-queue', ReviewQueue);
define('uk-review', Review);

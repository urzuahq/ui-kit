import { define, el } from '../../core/dom';
import { pushEscape } from '../../core/keys';
import type { HoldButton } from '../hold-button/hold-button';

export interface BatchDetail {
  pattern: string;
  /** `data-id` of every checked item. */
  ids: string[];
  by: string;
  at: Date;
}

function clock(at: Date): string {
  return at.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/**
 * `<uk-batch-approval pattern="pnpm test *" by="you">` around a
 * `.uk-batch__items` list of checkbox items and a `<uk-hold-button>`.
 * Keeps `[data-count]` text in step with the checked items, and on a full
 * hold fires `uk-batch`. "Review one by one" (`[data-dismiss]`) or Esc fires
 * `uk-batch-dismiss`.
 */
export class BatchApproval extends HTMLElement {
  private popEscape: (() => void) | null = null;
  private submitted = el('p', {
    class: 'uk-batch__submitted',
    hidden: '',
    role: 'status',
  });

  connectedCallback(): void {
    this.classList.add('uk-batch');
    if (!this.getAttribute('role')) this.setAttribute('role', 'group');
    if (!this.contains(this.submitted)) this.append(this.submitted);
    this.sync();
    this.addEventListener('change', this.sync);
    this.addEventListener('uk-hold', this.onHold);
    this.addEventListener('click', this.onClick);
    this.addEventListener('focusin', this.onFocusIn);
    this.addEventListener('focusout', this.onFocusOut);
  }

  disconnectedCallback(): void {
    this.popEscape?.();
    this.popEscape = null;
    this.removeEventListener('change', this.sync);
    this.removeEventListener('uk-hold', this.onHold);
    this.removeEventListener('click', this.onClick);
    this.removeEventListener('focusin', this.onFocusIn);
    this.removeEventListener('focusout', this.onFocusOut);
  }

  get pattern(): string {
    return this.getAttribute('pattern') ?? '';
  }

  get checked(): HTMLInputElement[] {
    return [
      ...this.querySelectorAll<HTMLInputElement>(
        '.uk-batch__item input[type="checkbox"]'
      ),
    ].filter(i => i.checked);
  }

  get ids(): string[] {
    return this.checked.map(
      i => i.closest<HTMLElement>('.uk-batch__item')?.dataset.id ?? i.value
    );
  }

  private sync = (): void => {
    const n = this.checked.length;
    for (const node of this.querySelectorAll('[data-count]'))
      node.textContent = String(n);
    const hold = this.querySelector<HoldButton>('uk-hold-button');
    const button = hold?.querySelector('button');
    if (button) button.disabled = n === 0;
  };

  private onHold = (event: Event): void => {
    event.stopPropagation();
    const ids = this.ids;
    if (ids.length === 0) return;
    const detail: BatchDetail = {
      pattern: this.pattern,
      ids,
      by: this.getAttribute('by') ?? 'you',
      at: new Date(),
    };
    const go = this.dispatchEvent(
      new CustomEvent<BatchDetail>('uk-batch', {
        bubbles: true,
        cancelable: true,
        detail,
      })
    );
    if (!go) {
      this.querySelector<HoldButton>('uk-hold-button')?.reset();
      return;
    }
    this.popEscape?.();
    this.popEscape = null;
    this.dataset.decided = '';
    this.submitted.hidden = false;
    this.submitted.textContent = `Submitted · Allowed ${ids.length} matching ${detail.pattern} by ${detail.by}, ${clock(detail.at)}`;
  };

  private dismiss(): void {
    this.dispatchEvent(new CustomEvent('uk-batch-dismiss', { bubbles: true }));
  }

  private onClick = (event: Event): void => {
    if ((event.target as Element).closest('[data-dismiss]')) this.dismiss();
  };

  private onFocusIn = (): void => {
    if (this.popEscape || this.hasAttribute('data-decided')) return;
    this.popEscape = pushEscape(() => {
      this.dismiss();
      return true;
    });
  };

  private onFocusOut = (event: FocusEvent): void => {
    if (
      event.relatedTarget instanceof Node &&
      this.contains(event.relatedTarget)
    )
      return;
    this.popEscape?.();
    this.popEscape = null;
  };
}

define('uk-batch-approval', BatchApproval);

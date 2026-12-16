import { define, el } from '../../core/dom';
import { pushEscape } from '../../core/keys';
import type { HoldButton } from '../hold-button/hold-button';

export interface BatchDetail {
  pattern: string;
  /** `data-id` of every checked item. */
  ids: string[];
  by: string;
  at: Date;
  /** Call once the server accepted the batch. Ends the pending state. */
  confirm: () => void;
  /** Call when the server refused it. Shows the message and allows a retry. */
  fail: (message?: string) => void;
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
 *
 * Add `fixed` for a list with no checkboxes: every `.uk-batch__item` is
 * included and the count is the number of items.
 *
 * A full hold does not report success. The bar enters `data-state="pending"`
 * ("Submitting…", controls disabled, `aria-busy`) until the server answers:
 * call `detail.confirm()` / `detail.fail(message)` from the `uk-batch`
 * listener, or `bar.confirm()` / `bar.fail(message)` later. Confirm collapses
 * to "Submitted · Allowed n …". Fail sets `data-state="failed"`, shows
 * "Failed · message" and re-enables the hold to retry. Add `optimistic` to
 * confirm at once, without waiting. Cancelling `uk-batch` with
 * `preventDefault()` still resets the hold.
 */
export class BatchApproval extends HTMLElement {
  private popEscape: (() => void) | null = null;
  private attempt: BatchDetail | null = null;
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

  get fixed(): boolean {
    return this.hasAttribute('fixed');
  }

  get pending(): boolean {
    return this.dataset.state === 'pending';
  }

  get checked(): HTMLInputElement[] {
    return [
      ...this.querySelectorAll<HTMLInputElement>(
        '.uk-batch__item input[type="checkbox"]'
      ),
    ].filter(i => i.checked);
  }

  private get items(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('.uk-batch__item')];
  }

  get ids(): string[] {
    if (this.fixed)
      return this.items.map(i => i.dataset.id ?? i.textContent?.trim() ?? '');
    return this.checked.map(
      i => i.closest<HTMLElement>('.uk-batch__item')?.dataset.id ?? i.value
    );
  }

  private sync = (): void => {
    const n = this.ids.length;
    const busy = this.pending;
    for (const node of this.querySelectorAll('[data-count]'))
      node.textContent = String(n);
    const hold = this.querySelector<HoldButton>('uk-hold-button');
    const button = hold?.querySelector('button');
    if (button) button.disabled = n === 0 || busy;
    for (const box of this.querySelectorAll<HTMLInputElement>(
      '.uk-batch__item input[type="checkbox"]'
    ))
      box.disabled = busy;
    for (const dismiss of this.querySelectorAll<HTMLButtonElement>(
      'button[data-dismiss]'
    ))
      dismiss.disabled = busy;
  };

  private onHold = (event: Event): void => {
    event.stopPropagation();
    const ids = this.ids;
    if (ids.length === 0 || this.pending) return;
    const detail: BatchDetail = {
      pattern: this.pattern,
      ids,
      by: this.getAttribute('by') ?? 'you',
      at: new Date(),
      confirm: () => this.confirm(detail),
      fail: message => this.fail(message, detail),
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
    this.attempt = detail;
    if (this.hasAttribute('optimistic')) {
      this.confirm(detail);
      return;
    }
    this.dataset.state = 'pending';
    this.setAttribute('aria-busy', 'true');
    this.submitted.hidden = false;
    this.submitted.setAttribute('role', 'status');
    this.submitted.textContent = `Submitting… Allowing ${ids.length} matching ${detail.pattern}`;
    this.sync();
  };

  /** Ends the pending state: the server accepted the batch. */
  confirm(attempt: BatchDetail | null = this.attempt): void {
    if (
      !attempt ||
      attempt !== this.attempt ||
      this.hasAttribute('data-decided')
    )
      return;
    this.attempt = null;
    this.removeAttribute('aria-busy');
    delete this.dataset.state;
    this.dataset.decided = '';
    this.submitted.hidden = false;
    this.submitted.setAttribute('role', 'status');
    this.submitted.textContent = `Submitted · Allowed ${attempt.ids.length} matching ${attempt.pattern} by ${attempt.by}, ${clock(attempt.at)}`;
    this.sync();
  }

  /** Ends the pending state: the server refused. The hold can be tried again. */
  fail(message?: string, attempt: BatchDetail | null = this.attempt): void {
    if (!attempt || attempt !== this.attempt || !this.pending) return;
    this.attempt = null;
    this.removeAttribute('aria-busy');
    this.dataset.state = 'failed';
    this.submitted.hidden = false;
    this.submitted.setAttribute('role', 'alert');
    this.submitted.textContent = `Failed · ${message?.trim() || 'Nothing was allowed'}. Hold to try again.`;
    this.querySelector<HoldButton>('uk-hold-button')?.reset();
    this.sync();
  }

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

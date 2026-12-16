import { define, el, prefersReducedMotion } from '../../core/dom';
import { comboLabel } from '../../core/keys';

const TITLE_COUNT = /^\(\d+\)\s/;

/** "(2) Inbox" for a count, the bare title for zero. Replaces an existing count. */
export function titleWithCount(title: string, count: number): string {
  const bare = title.replace(TITLE_COUNT, '');
  return count > 0 ? `(${count}) ${bare}` : bare;
}

const flashTimers = new WeakMap<Element, ReturnType<typeof setTimeout>>();

/** Plays the one-shot arrival flash on an element (no-op under reduced motion). */
export function flash(
  target: Element,
  attribute = 'data-attention-flash',
  ms = 600
): void {
  if (prefersReducedMotion()) return;
  const prev = flashTimers.get(target);
  if (prev) clearTimeout(prev);
  target.removeAttribute(attribute);
  // Force a style flush so the animation restarts.
  void (target as HTMLElement).offsetWidth;
  target.setAttribute(attribute, '');
  flashTimers.set(
    target,
    setTimeout(() => target.removeAttribute(attribute), ms)
  );
}

/**
 * `<uk-attention-badge count="2" combo="mod+shift+u" tab-title>`.
 * Shows "← 2 need you" with the jump shortcut, or "All clear" at zero.
 * With `tab-title`, keeps "(2) " at the front of `document.title`. Flashes
 * once when the count goes up. Clicking fires `uk-latest-needs`.
 */
export class AttentionBadge extends HTMLElement {
  static observedAttributes = ['count', 'combo', 'label'];
  private button = el('button', { class: 'uk-attn', type: 'button' });
  private shown = -1;

  connectedCallback(): void {
    if (!this.contains(this.button)) {
      this.replaceChildren(this.button);
      this.button.addEventListener('click', this.onClick);
    }
    this.renderBadge();
  }

  disconnectedCallback(): void {
    if (this.hasAttribute('tab-title'))
      document.title = titleWithCount(document.title, 0);
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.renderBadge();
  }

  get count(): number {
    const n = Number(this.getAttribute('count'));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  set count(value: number) {
    this.setAttribute('count', String(value));
  }

  private renderBadge(): void {
    const n = this.count;
    const label = this.getAttribute('label') ?? 'need you';
    const combo = this.getAttribute('combo') ?? 'mod+shift+u';
    this.button.dataset.count = String(n);
    if (n === 0) {
      this.button.replaceChildren('All clear');
      this.button.setAttribute('aria-label', 'All clear. Nothing needs you');
    } else {
      this.button.replaceChildren(
        el('span', { 'aria-hidden': 'true' }, '←'),
        el('span', { class: 'uk-attn__count' }, String(n)),
        ` ${label}`,
        el('span', { class: 'uk-sr-only' }, '. Jump to the latest'),
        el('kbd', { class: 'uk-kbd', 'aria-hidden': 'true' }, comboLabel(combo))
      );
      this.button.removeAttribute('aria-label');
    }
    if (this.hasAttribute('tab-title'))
      document.title = titleWithCount(document.title, n);
    if (this.shown >= 0 && n > this.shown) flash(this.button, 'data-flash');
    this.shown = n;
  }

  private onClick = (): void => {
    if (this.count > 0)
      this.dispatchEvent(new CustomEvent('uk-latest-needs', { bubbles: true }));
  };
}

define('uk-attention-badge', AttentionBadge);

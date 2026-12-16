import { define } from '../../core/dom';

/** The visible text for a count: "99+" above `max`, "" when zero is hidden. */
export function formatCount(
  count: number,
  max: number,
  showZero = false
): string {
  if (!(count > 0)) return showZero ? '0' : '';
  return max > 0 && count > max ? `${max}+` : String(count);
}

/**
 * `<uk-counter-badge count="3" max="99" label="need you" tone="needs">`
 * Renders the number and sets an accessible name such as "3 need you".
 * Above `max` it shows "99+" while the name keeps the true count.
 * Zero is hidden unless `show-zero` is set. Server HTML can use
 * `<span class="uk-counter" data-tone="needs">3</span>` with no script.
 */
export class CounterBadge extends HTMLElement {
  static observedAttributes = ['count', 'max', 'label', 'show-zero', 'tone'];

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.render();
  }

  private render(): void {
    const raw = Number(this.getAttribute('count'));
    const count = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
    const maxAttr = this.getAttribute('max');
    const max = maxAttr == null ? 99 : Number(maxAttr);
    const text = formatCount(count, max, this.hasAttribute('show-zero'));
    this.hidden = text === '';
    this.textContent = text;
    const tone = this.getAttribute('tone');
    if (tone) this.dataset.tone = tone;
    else delete this.dataset.tone;
    const label = this.getAttribute('label');
    this.setAttribute('role', 'img');
    this.setAttribute(
      'aria-label',
      label ? `${count} ${label}` : String(count)
    );
  }
}

define('uk-counter-badge', CounterBadge);

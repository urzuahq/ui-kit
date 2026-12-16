import { define, el } from '../../core/dom';

const NEAR_RATIO = 0.1;
const ANNOUNCE_DELAY = 600;

/**
 * `<uk-textarea max-rows="8">` around a `.uk-textarea`. It grows with its
 * content up to `max-rows` lines, then scrolls. When the textarea has
 * `maxlength`, a `.uk-field__count` shows "used / max" and a polite live
 * region announces the characters left once the limit is near.
 */
export class UkTextarea extends HTMLElement {
  private counter: HTMLElement | null = null;
  private live: HTMLElement | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  connectedCallback(): void {
    const area = this.area;
    if (!area) return;
    area.addEventListener('input', this.update);
    this.setup();
    this.update();
  }

  disconnectedCallback(): void {
    this.area?.removeEventListener('input', this.update);
    clearTimeout(this.timer);
  }

  get area(): HTMLTextAreaElement | null {
    return this.querySelector('textarea');
  }

  get maxRows(): number {
    const rows = Number(this.getAttribute('max-rows'));
    return Number.isFinite(rows) && rows > 0 ? rows : Infinity;
  }

  private get limit(): number {
    const max = Number(this.area?.getAttribute('maxlength'));
    return Number.isFinite(max) && max > 0 ? max : 0;
  }

  /** Re-measures after a programmatic value change. */
  refresh(): void {
    this.update();
  }

  private setup(): void {
    const area = this.area;
    if (!area || !this.limit) return;
    this.counter = this.querySelector('.uk-field__count');
    if (!this.counter) {
      this.counter = el('span', { class: 'uk-field__count' });
      this.append(this.counter);
    }
    this.counter.setAttribute('aria-hidden', 'true');
    this.live = el('span', {
      class: 'uk-sr-only',
      role: 'status',
      'aria-live': 'polite',
    });
    this.append(this.live);
  }

  private update = (): void => {
    this.grow();
    this.count();
  };

  private grow(): void {
    const area = this.area;
    if (!area) return;
    const style = getComputedStyle(area);
    const line = parseFloat(style.lineHeight) || 20;
    const box = (...sides: string[]): number =>
      sides.reduce(
        (sum, s) => sum + (parseFloat(style.getPropertyValue(s)) || 0),
        0
      );
    const chrome =
      box('padding-top', 'padding-bottom') +
      box('border-top-width', 'border-bottom-width');
    const max = this.maxRows * line + chrome;
    area.style.height = 'auto';
    if (!area.scrollHeight) {
      area.style.height = '';
      return;
    }
    const wanted =
      area.scrollHeight + box('border-top-width', 'border-bottom-width');
    area.style.height = `${Math.min(wanted, max)}px`;
    area.style.overflowY = wanted > max ? 'auto' : 'hidden';
  }

  private count(): void {
    const area = this.area;
    const counter = this.counter;
    if (!area || !counter) return;
    const max = this.limit;
    const used = area.value.length;
    const left = max - used;
    counter.textContent = `${used} / ${max}`;
    const near = left <= Math.max(1, Math.ceil(max * NEAR_RATIO));
    counter.toggleAttribute('data-near', near);
    counter.toggleAttribute('data-limit', left <= 0);
    clearTimeout(this.timer);
    if (!near) {
      if (this.live) this.live.textContent = '';
      return;
    }
    this.timer = setTimeout(() => {
      if (!this.live) return;
      this.live.textContent =
        left <= 0
          ? 'Character limit reached'
          : `${left} ${left === 1 ? 'character' : 'characters'} left`;
    }, ANNOUNCE_DELAY);
  }
}

define('uk-textarea', UkTextarea);

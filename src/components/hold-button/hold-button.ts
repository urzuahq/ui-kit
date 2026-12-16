import { define, el, nextId } from '../../core/dom';
import { arm, disarm } from '../button/button';

const DEFAULT_MS = 600;

/**
 * `<uk-hold-button duration="600"><button class="uk-btn">Hold to allow</button></uk-hold-button>`
 * Pointer or Space/Enter must be held for the whole duration; fires `uk-hold`
 * when it completes. Early release resets with no effect, and a timeout
 * never decides anything on its own.
 *
 * With `data-confirm` on the button the first press only arms it (same armed
 * state, label, Esc, blur and 4s timeout as a confirm button); a full hold
 * while armed then fires `uk-hold`, followed by `uk-confirm` (detail
 * `{ button }`), and disarms. A hold that starts unarmed arms and decides
 * nothing: release and press again.
 */
export class HoldButton extends HTMLElement {
  private ring = el('span', { class: 'uk-hold__ring', 'aria-hidden': 'true' });
  private timer: ReturnType<typeof setTimeout> | null = null;
  private frame = 0;
  private startedAt = 0;

  connectedCallback(): void {
    const button = this.button;
    if (!button) return;
    button.classList.add('uk-hold');
    // Arming swaps the label text, which would wipe the ring without a label span.
    if (
      button.hasAttribute('data-confirm') &&
      !button.querySelector('.uk-btn__label')
    ) {
      const label = el('span', { class: 'uk-btn__label' });
      label.append(
        ...[...button.childNodes].filter(node => node !== this.ring)
      );
      button.append(label);
    }
    if (!button.contains(this.ring)) button.prepend(this.ring);
    if (!button.hasAttribute('aria-describedby')) {
      const hint = el(
        'span',
        { class: 'uk-sr-only', id: nextId('uk-hold') },
        `Press and hold for ${(this.duration / 1000).toFixed(1)} seconds`
      );
      this.append(hint);
      button.setAttribute('aria-describedby', hint.id);
    }
    button.addEventListener('pointerdown', this.onPointerDown);
    button.addEventListener('keydown', this.onKeyDown);
    button.addEventListener('keyup', this.cancel);
    button.addEventListener('pointerup', this.cancel);
    button.addEventListener('pointerleave', this.cancel);
    button.addEventListener('pointercancel', this.cancel);
    button.addEventListener('blur', this.cancel);
    button.addEventListener('click', this.swallowClick);
  }

  disconnectedCallback(): void {
    this.cancel();
    const button = this.button;
    if (!button) return;
    button.removeEventListener('pointerdown', this.onPointerDown);
    button.removeEventListener('keydown', this.onKeyDown);
    button.removeEventListener('keyup', this.cancel);
    button.removeEventListener('pointerup', this.cancel);
    button.removeEventListener('pointerleave', this.cancel);
    button.removeEventListener('pointercancel', this.cancel);
    button.removeEventListener('blur', this.cancel);
    button.removeEventListener('click', this.swallowClick);
  }

  get button(): HTMLButtonElement | null {
    return this.querySelector('button');
  }

  get duration(): number {
    const v = Number(this.getAttribute('duration'));
    return v > 0 ? v : DEFAULT_MS;
  }

  get holding(): boolean {
    return this.timer !== null;
  }

  /** Resets so the button can be held again. */
  reset(): void {
    this.cancel();
    if (this.button) disarm(this.button);
    delete this.button?.dataset.done;
    this.setProgress(0);
  }

  private setProgress(p: number): void {
    this.button?.style.setProperty(
      '--uk-hold-progress',
      String(Math.max(0, Math.min(1, p)))
    );
  }

  private get confirming(): boolean {
    return !!this.button?.hasAttribute('data-confirm');
  }

  private get armed(): boolean {
    return this.button?.dataset.state === 'armed';
  }

  private press(): void {
    const button = this.button;
    if (!button || button.disabled || this.timer) return;
    if (this.confirming && !this.armed) {
      if (!button.hasAttribute('data-done'))
        arm(button, button.dataset.confirm || 'Press again');
      return;
    }
    this.start();
  }

  private start(): void {
    const button = this.button;
    if (
      !button ||
      button.disabled ||
      this.timer ||
      button.hasAttribute('data-done')
    )
      return;
    this.startedAt = performance.now();
    button.dataset.holding = '';
    const tick = (): void => {
      this.setProgress((performance.now() - this.startedAt) / this.duration);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
    this.timer = setTimeout(this.complete, this.duration);
  }

  private complete = (): void => {
    this.stopTimers();
    const button = this.button;
    if (!button) return;
    delete button.dataset.holding;
    if (this.confirming && !this.armed) {
      this.setProgress(0);
      return;
    }
    button.dataset.done = '';
    this.setProgress(1);
    if (this.confirming) disarm(button);
    this.dispatchEvent(new CustomEvent('uk-hold', { bubbles: true }));
    if (this.confirming)
      button.dispatchEvent(
        new CustomEvent('uk-confirm', { bubbles: true, detail: { button } })
      );
  };

  private stopTimers(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    cancelAnimationFrame(this.frame);
  }

  private cancel = (): void => {
    if (!this.timer) return;
    this.stopTimers();
    delete this.button?.dataset.holding;
    this.setProgress(0);
  };

  private onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    this.press();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) this.press();
  };

  /** A plain click is not a hold. */
  private swallowClick = (event: Event): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
}

define('uk-hold-button', HoldButton);

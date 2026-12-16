import { define, el, nextId } from '../../core/dom';

/**
 * `<uk-slider prefix="$" suffix="/day">` around an `input.uk-slider` of
 * type range. It keeps `--_value` (0 to 100) on the input for the filled
 * track, writes the formatted value into the `<output class="uk-slider__value">`
 * and sets `aria-valuetext`. The native input stays the source of truth.
 */
export class UkSlider extends HTMLElement {
  connectedCallback(): void {
    const input = this.input;
    if (!input) return;
    input.addEventListener('input', this.sync);
    input.addEventListener('change', this.sync);
    this.sync();
  }

  disconnectedCallback(): void {
    this.input?.removeEventListener('input', this.sync);
    this.input?.removeEventListener('change', this.sync);
  }

  get input(): HTMLInputElement | null {
    return this.querySelector('input[type="range"]');
  }

  get output(): HTMLOutputElement | null {
    return this.querySelector('output');
  }

  get formatted(): string {
    const value = this.input?.value ?? '';
    return `${this.getAttribute('prefix') ?? ''}${value}${this.getAttribute('suffix') ?? ''}`;
  }

  /** Re-reads the input after its value was set from script. */
  refresh(): void {
    this.sync();
  }

  private sync = (): void => {
    const input = this.input;
    if (!input) return;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const span = max - min;
    const pct = span > 0 ? ((Number(input.value) - min) / span) * 100 : 0;
    input.style.setProperty('--_value', String(Math.round(pct * 100) / 100));
    let out = this.output;
    if (!out) {
      out = el('output', { class: 'uk-slider__value' });
      this.prepend(out);
    }
    if (!input.id) input.id = nextId('uk-slider');
    const label = this.querySelector('label');
    if (label && !label.htmlFor) label.htmlFor = input.id;
    out.setAttribute('for', input.id);
    out.setAttribute('aria-live', 'off');
    out.textContent = this.formatted;
    input.setAttribute('aria-valuetext', this.formatted);
  };
}

define('uk-slider', UkSlider);

import { define } from '../../core/dom';
import { stateInfo } from '../../states';

export type ProcessState = 'alive' | 'exited' | 'sleeping';

const SPIN_MS = 900;

/**
 * `<uk-status-glyph state="working" process="alive" size="12">`
 * Shape and colour come from CSS; this keeps the accessible name in step.
 */
export class StatusGlyph extends HTMLElement {
  static observedAttributes = ['state', 'process', 'size', 'label'];

  connectedCallback(): void {
    // Negative delay phase-locks every spinner to the same clock.
    this.style.setProperty(
      '--uk-spin-phase',
      String(Math.round(performance.now() % SPIN_MS))
    );
    this.sync();
  }

  attributeChangedCallback(): void {
    this.sync();
  }

  get state(): string {
    return this.getAttribute('state') ?? 'idle';
  }

  set state(value: string) {
    this.setAttribute('state', value);
  }

  private sync(): void {
    const info = stateInfo(this.state);
    this.dataset.state = info.id;
    const size = this.getAttribute('size');
    if (size) this.dataset.size = size;
    else delete this.dataset.size;
    const process = this.getAttribute('process') as ProcessState | null;
    if (process && process !== 'alive') this.dataset.process = process;
    else delete this.dataset.process;

    const label = this.getAttribute('label') ?? info.label;
    const name =
      process === 'exited'
        ? `${label} (process exited)`
        : process === 'sleeping'
          ? `${label} (process sleeping)`
          : label;
    if (this.hasAttribute('decorative')) {
      this.setAttribute('aria-hidden', 'true');
      this.removeAttribute('role');
      this.removeAttribute('aria-label');
    } else {
      this.setAttribute('role', 'img');
      this.setAttribute('aria-label', name);
      this.removeAttribute('aria-hidden');
    }
    this.title = name;
  }
}

define('uk-status-glyph', StatusGlyph);

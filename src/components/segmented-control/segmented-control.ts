import { define, el } from '../../core/dom';

/**
 * `<uk-segmented class="uk-segmented">` around labelled radios.
 * Adds the gliding thumb; selection, keyboard and form value stay native.
 * `value="needs"` picks a radio declaratively, as `checked` on the radio does.
 */
export class SegmentedControl extends HTMLElement {
  static observedAttributes = ['value'];

  private thumb = el('span', {
    class: 'uk-segmented__thumb',
    'aria-hidden': 'true',
  });
  private resize: ResizeObserver | null = null;

  connectedCallback(): void {
    this.classList.add('uk-segmented');
    if (!this.getAttribute('role')) this.setAttribute('role', 'radiogroup');
    this.prepend(this.thumb);
    this.dataset.enhanced = '';
    this.addEventListener('change', this.place);
    if (typeof ResizeObserver !== 'undefined') {
      this.resize = new ResizeObserver(this.place);
      this.resize.observe(this);
    }
    const initial = this.getAttribute('value');
    if (initial !== null) this.value = initial;
    this.place();
  }

  attributeChangedCallback(): void {
    const next = this.getAttribute('value');
    if (next !== null && this.isConnected) this.value = next;
  }

  disconnectedCallback(): void {
    this.removeEventListener('change', this.place);
    this.resize?.disconnect();
  }

  get value(): string | null {
    return this.checked()?.value ?? null;
  }

  set value(next: string | null) {
    const input = [...this.inputs()].find(i => i.value === next);
    if (input) {
      input.checked = true;
      this.place();
    }
  }

  private inputs(): NodeListOf<HTMLInputElement> {
    return this.querySelectorAll('input[type="radio"]');
  }

  private checked(): HTMLInputElement | null {
    return this.querySelector('input[type="radio"]:checked');
  }

  private place = (): void => {
    const label = this.checked()?.closest('label');
    if (!label) {
      this.thumb.hidden = true;
      return;
    }
    this.thumb.hidden = false;
    this.thumb.style.setProperty('--_x', `${label.offsetLeft}px`);
    this.thumb.style.setProperty('--_w', `${label.offsetWidth}px`);
  };
}

define('uk-segmented', SegmentedControl);

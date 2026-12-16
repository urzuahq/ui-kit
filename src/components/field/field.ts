import { define, el, nextId } from '../../core/dom';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const VALIDITY_KEYS: [keyof ValidityState, string][] = [
  ['valueMissing', 'value-missing'],
  ['typeMismatch', 'type-mismatch'],
  ['patternMismatch', 'pattern-mismatch'],
  ['tooShort', 'too-short'],
  ['tooLong', 'too-long'],
  ['rangeUnderflow', 'range-underflow'],
  ['rangeOverflow', 'range-overflow'],
  ['stepMismatch', 'step-mismatch'],
  ['badInput', 'bad-input'],
  ['customError', 'custom-error'],
];

function camel(name: string): string {
  return name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}

/**
 * `<uk-field class="uk-field">` around a label, one control, an optional
 * `.uk-field__hint` and an optional `.uk-field__error`. It wires `for`,
 * `aria-describedby` and `aria-invalid`, and validates with the browser's
 * constraint rules on blur and on form submit. Custom messages come from
 * `data-error` or `data-error-value-missing`, `data-error-type-mismatch`,
 * `data-error-pattern-mismatch`, and so on, set on the field or the control.
 */
export class Field extends HTMLElement {
  private message = '';
  private own = new Set<string>();

  connectedCallback(): void {
    this.classList.add('uk-field');
    const control = this.control;
    if (!control) return;
    if (!control.id) control.id = nextId('uk-control');
    const label = this.querySelector<HTMLLabelElement>('label');
    if (label && !label.htmlFor && !label.contains(control)) {
      label.htmlFor = control.id;
    }
    const hint = this.querySelector<HTMLElement>('.uk-field__hint');
    if (hint) {
      if (!hint.id) hint.id = nextId('uk-hint');
      this.own.add(hint.id);
    }
    const error = this.errorEl;
    if (error) {
      if (!error.id) error.id = nextId('uk-error');
      this.own.add(error.id);
    }
    if (
      this.hasAttribute('data-invalid') ||
      control.getAttribute('aria-invalid') === 'true'
    ) {
      this.message =
        error?.querySelector('.uk-field__message')?.textContent ??
        error?.textContent?.trim() ??
        '';
      this.render(true);
    } else {
      this.render(false);
    }
    control.addEventListener('blur', this.onBlur);
    control.addEventListener('input', this.onInput);
    control.addEventListener('change', this.onInput);
    control.addEventListener('invalid', this.onInvalid);
  }

  disconnectedCallback(): void {
    const control = this.control;
    control?.removeEventListener('blur', this.onBlur);
    control?.removeEventListener('input', this.onInput);
    control?.removeEventListener('change', this.onInput);
    control?.removeEventListener('invalid', this.onInvalid);
  }

  get control(): Control | null {
    return this.querySelector<Control>(
      'input:not([type="hidden"]), select, textarea'
    );
  }

  private get errorEl(): HTMLElement | null {
    return this.querySelector<HTMLElement>('.uk-field__error');
  }

  get invalid(): boolean {
    return this.hasAttribute('data-invalid');
  }

  /** Validates now; returns true when the control is valid. */
  validate(): boolean {
    const control = this.control;
    if (!control || typeof control.validity === 'undefined') return true;
    if (control.validity.valid) {
      this.clearError();
      return true;
    }
    this.setError(this.messageFor(control));
    return false;
  }

  /** Shows `text` as the error, for example one returned by the server. */
  setError(text: string): void {
    this.message = text;
    this.render(true);
  }

  clearError(): void {
    this.message = '';
    this.render(false);
  }

  private messageFor(control: Control): string {
    for (const [key, name] of VALIDITY_KEYS) {
      if (!control.validity[key]) continue;
      const custom =
        this.dataset[camel(`error-${name}`)] ??
        control.dataset[camel(`error-${name}`)];
      if (custom) return custom;
    }
    return (
      this.dataset.error ?? control.dataset.error ?? control.validationMessage
    );
  }

  private render(invalid: boolean): void {
    const control = this.control;
    if (!control) return;
    this.toggleAttribute('data-invalid', invalid);
    if (invalid) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
    let error = this.errorEl;
    if (invalid && !error) {
      error = el('p', { class: 'uk-field__error' });
      error.id = nextId('uk-error');
      this.own.add(error.id);
      this.append(error);
    }
    if (error) {
      if (invalid) {
        const text = this.message || 'Check this value.';
        let msg = error.querySelector<HTMLElement>('.uk-field__message');
        if (!msg) {
          error.replaceChildren(
            el('span', {
              class: 'uk-icon',
              'data-icon': 'warning',
              'aria-hidden': 'true',
            }),
            el('span', { class: 'uk-field__message' })
          );
          msg = error.querySelector<HTMLElement>('.uk-field__message');
        }
        if (msg && msg.textContent !== text) msg.textContent = text;
      }
      error.hidden = !invalid;
    }
    this.describe(control, invalid);
  }

  private describe(control: Control, invalid: boolean): void {
    const outside = (control.getAttribute('aria-describedby') ?? '')
      .split(/\s+/)
      .filter(id => id && !this.own.has(id));
    const hint = this.querySelector<HTMLElement>('.uk-field__hint');
    const ids = [...outside];
    if (hint?.id) ids.push(hint.id);
    if (invalid && this.errorEl?.id) ids.push(this.errorEl.id);
    if (ids.length) control.setAttribute('aria-describedby', ids.join(' '));
    else control.removeAttribute('aria-describedby');
  }

  private onBlur = (): void => {
    this.validate();
  };

  private onInput = (): void => {
    if (this.invalid) this.validate();
  };

  private onInvalid = (event: Event): void => {
    event.preventDefault();
    const control = this.control;
    if (!control) return;
    this.setError(this.messageFor(control));
    const first = [...(control.form?.elements ?? [])].find(
      e => 'validity' in e && !(e as Control).validity.valid
    );
    if (first === control) control.focus();
  };
}

define('uk-field', Field);

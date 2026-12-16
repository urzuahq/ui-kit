import './field';

import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import type { Field } from './field';

afterEach(() => {
  document.body.replaceChildren();
});

function mount(extra = '', input = ''): Field {
  return render(`
    <uk-field class="uk-field" ${extra}>
      <label class="uk-field__label">Branch name</label>
      <input class="uk-input" required ${input} />
      <p class="uk-field__hint">Lowercase, no spaces.</p>
      <p class="uk-field__error" hidden></p>
    </uk-field>`) as Field;
}

describe('<uk-field>', () => {
  it('wires label, hint and control', () => {
    const f = mount();
    const input = f.querySelector('input') as HTMLInputElement;
    const label = f.querySelector('label') as HTMLLabelElement;
    const hint = f.querySelector('.uk-field__hint') as HTMLElement;
    expect(input.id).toBeTruthy();
    expect(label.htmlFor).toBe(input.id);
    expect(input.getAttribute('aria-describedby')).toBe(hint.id);
    expect(input.hasAttribute('aria-invalid')).toBe(false);
    expect(f.hasAttribute('data-invalid')).toBe(false);
  });

  it('wraps a control inside the label without adding for', () => {
    const f = render(`
      <uk-field><label>Machine <input /></label></uk-field>`) as Field;
    expect(f.querySelector('label')?.htmlFor).toBe('');
  });

  it('shows the browser message on blur and links the error', () => {
    const f = mount();
    const input = f.querySelector('input') as HTMLInputElement;
    const error = f.querySelector('.uk-field__error') as HTMLElement;
    input.dispatchEvent(new FocusEvent('blur'));
    expect(f.hasAttribute('data-invalid')).toBe(true);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(error.hidden).toBe(false);
    expect(error.querySelector('.uk-icon')).not.toBeNull();
    expect(error.querySelector('.uk-field__message')?.textContent).toBeTruthy();
    expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(
      error.id
    );
  });

  it('uses a data-error-value-missing message over the browser one', () => {
    const f = mount('data-error-value-missing="Name the branch first."');
    const input = f.querySelector('input') as HTMLInputElement;
    input.dispatchEvent(new FocusEvent('blur'));
    expect(f.querySelector('.uk-field__message')?.textContent).toBe(
      'Name the branch first.'
    );
  });

  it('falls back to data-error', () => {
    const f = mount('data-error="Not valid."');
    f.querySelector('input')?.dispatchEvent(new FocusEvent('blur'));
    expect(f.querySelector('.uk-field__message')?.textContent).toBe(
      'Not valid.'
    );
  });

  it('clears the error once the value is valid', () => {
    const f = mount();
    const input = f.querySelector('input') as HTMLInputElement;
    const error = f.querySelector('.uk-field__error') as HTMLElement;
    input.dispatchEvent(new FocusEvent('blur'));
    input.value = 'feat/forms';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(f.hasAttribute('data-invalid')).toBe(false);
    expect(input.hasAttribute('aria-invalid')).toBe(false);
    expect(error.hidden).toBe(true);
    expect(input.getAttribute('aria-describedby')).toBe(
      f.querySelector('.uk-field__hint')?.id
    );
  });

  it('does not nag while typing before the first blur', () => {
    const f = mount();
    const input = f.querySelector('input') as HTMLInputElement;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(f.hasAttribute('data-invalid')).toBe(false);
  });

  it('shows the error when the form is submitted invalid', () => {
    const form = render(`
      <form><uk-field><label>Branch</label><input required /></uk-field></form>`) as HTMLFormElement;
    const field = form.querySelector('uk-field') as Field;
    const input = form.querySelector('input') as HTMLInputElement;
    input.dispatchEvent(new Event('invalid', { cancelable: true }));
    expect(field.hasAttribute('data-invalid')).toBe(true);
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('keeps describedby ids it does not own', () => {
    const f = mount('', 'aria-describedby="elsewhere"');
    const input = f.querySelector('input') as HTMLInputElement;
    expect(input.getAttribute('aria-describedby')?.split(' ')).toEqual([
      'elsewhere',
      f.querySelector('.uk-field__hint')?.id,
    ]);
  });

  it('adopts a server-rendered error', () => {
    const f = render(`
      <uk-field data-invalid>
        <label>Budget</label>
        <input value="-4" aria-invalid="true" />
        <p class="uk-field__error"><span class="uk-icon" data-icon="warning"></span><span class="uk-field__message">Must be positive.</span></p>
      </uk-field>`) as Field;
    const input = f.querySelector('input') as HTMLInputElement;
    const error = f.querySelector('.uk-field__error') as HTMLElement;
    expect(error.hidden).toBe(false);
    expect(input.getAttribute('aria-describedby')).toBe(error.id);
  });

  it('setError and clearError work from script', () => {
    const f = mount();
    f.setError('Branch already exists.');
    expect(f.querySelector('.uk-field__message')?.textContent).toBe(
      'Branch already exists.'
    );
    f.clearError();
    expect(f.hasAttribute('data-invalid')).toBe(false);
  });
});

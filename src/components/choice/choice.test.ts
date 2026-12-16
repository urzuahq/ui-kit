import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import { setIndeterminate, syncIndeterminate } from './choice';

afterEach(() => {
  document.body.replaceChildren();
});

describe('indeterminate helpers', () => {
  it('mirrors data-indeterminate onto the property', () => {
    const root = render(
      `<div><input type="checkbox" class="uk-checkbox__input" data-indeterminate /><input type="checkbox" class="uk-checkbox__input" /></div>`
    );
    syncIndeterminate(root);
    const [a, b] = root.querySelectorAll('input');
    expect(a?.indeterminate).toBe(true);
    expect(b?.indeterminate).toBe(false);
  });

  it('sets and clears both together', () => {
    const root = render(`<input type="checkbox" class="uk-checkbox__input" />`);
    const input = root as HTMLInputElement;
    setIndeterminate(input, true);
    expect(input.indeterminate).toBe(true);
    expect(input.hasAttribute('data-indeterminate')).toBe(true);
    setIndeterminate(input, false);
    expect(input.indeterminate).toBe(false);
    expect(input.hasAttribute('data-indeterminate')).toBe(false);
  });
});

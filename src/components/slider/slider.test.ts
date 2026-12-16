import './slider';

import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import type { UkSlider } from './slider';

afterEach(() => {
  document.body.replaceChildren();
});

function mount(attrs = ''): UkSlider {
  return render(`
    <uk-slider ${attrs}>
      <label for="budget">Budget per day</label>
      <output class="uk-slider__value"></output>
      <input id="budget" class="uk-slider" type="range" min="0" max="200" step="10" value="50" />
    </uk-slider>`) as UkSlider;
}

describe('<uk-slider>', () => {
  it('syncs the fill, label and valuetext on load', () => {
    const s = mount('prefix="$"');
    const input = s.input as HTMLInputElement;
    expect(input.style.getPropertyValue('--_value')).toBe('25');
    expect(s.output?.textContent).toBe('$50');
    expect(input.getAttribute('aria-valuetext')).toBe('$50');
    expect(s.output?.getAttribute('for')).toBe('budget');
  });

  it('follows the input', () => {
    const s = mount('prefix="$" suffix="/day"');
    const input = s.input as HTMLInputElement;
    input.value = '150';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(input.style.getPropertyValue('--_value')).toBe('75');
    expect(s.output?.textContent).toBe('$150/day');
  });

  it('labels the input when the label has no for', () => {
    const s = render(
      `<uk-slider><label>Max turns</label><input type="range" /></uk-slider>`
    ) as UkSlider;
    const label = s.querySelector('label') as HTMLLabelElement;
    expect(label.htmlFor).toBe(s.input?.id);
    expect(label.htmlFor).not.toBe('');
  });

  it('refreshes after a value set from script', () => {
    const s = mount();
    (s.input as HTMLInputElement).value = '200';
    s.refresh();
    expect(s.input?.style.getPropertyValue('--_value')).toBe('100');
  });

  it('creates the output when the markup has none', () => {
    const s = render(
      `<uk-slider><input type="range" min="1" max="5" value="3" /></uk-slider>`
    ) as UkSlider;
    expect(s.output?.textContent).toBe('3');
    expect(s.input?.style.getPropertyValue('--_value')).toBe('50');
  });
});

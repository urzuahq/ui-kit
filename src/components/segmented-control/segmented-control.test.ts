import './segmented-control';

import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import type { SegmentedControl } from './segmented-control';

afterEach(() => {
  document.body.replaceChildren();
});

function mount(): SegmentedControl {
  render(`
    <uk-segmented aria-label="Filter">
      <label><input type="radio" name="f" value="all" checked>All</label>
      <label><input type="radio" name="f" value="needs">Needs you</label>
    </uk-segmented>`);
  return document.querySelector('uk-segmented') as SegmentedControl;
}

describe('<uk-segmented>', () => {
  it('enhances native radios with a radiogroup role and a thumb', () => {
    const seg = mount();
    expect(seg.getAttribute('role')).toBe('radiogroup');
    expect(seg.hasAttribute('data-enhanced')).toBe(true);
    expect(seg.querySelector('.uk-segmented__thumb')).not.toBeNull();
  });

  it('reads and writes the value through the radios', () => {
    const seg = mount();
    expect(seg.value).toBe('all');
    seg.value = 'needs';
    expect(
      (seg.querySelector('input[value="needs"]') as HTMLInputElement).checked
    ).toBe(true);
    expect(seg.value).toBe('needs');
  });

  it('takes its starting value from the value attribute', () => {
    render(`
      <uk-segmented aria-label="Filter" value="needs">
        <label><input type="radio" name="g" value="all">All</label>
        <label><input type="radio" name="g" value="needs">Needs you</label>
      </uk-segmented>`);
    const seg = document.querySelector('uk-segmented') as SegmentedControl;
    expect(seg.value).toBe('needs');
    seg.setAttribute('value', 'all');
    expect(seg.value).toBe('all');
  });
});

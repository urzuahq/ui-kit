import './feedback';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { Banner } from './feedback';

afterEach(() => document.body.replaceChildren());

describe('<uk-banner>', () => {
  it('adds a labelled dismiss button only when dismissible', () => {
    const plain = render(
      '<uk-banner class="uk-banner" data-tone="info">Nothing to do</uk-banner>'
    );
    expect(plain.querySelector('[data-dismiss]')).toBeNull();
    const banner = render(
      '<uk-banner class="uk-banner" data-tone="warning" dismissible>Quota at 90%</uk-banner>'
    );
    const button = banner.querySelector('[data-dismiss]');
    expect(button?.getAttribute('aria-label')).toBe('Dismiss');
  });

  it('hides and fires uk-dismiss once', () => {
    const banner = render(
      '<uk-banner class="uk-banner" data-tone="error" dismissible>devbox2 is offline</uk-banner>'
    ) as Banner;
    const seen = vi.fn();
    banner.addEventListener('uk-dismiss', seen);
    (banner.querySelector('[data-dismiss]') as HTMLElement).click();
    expect(banner.hidden).toBe(true);
    banner.dismiss();
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('keeps an authored dismiss button instead of adding another', () => {
    const banner = render(`
      <uk-banner class="uk-banner" dismissible>
        Saved
        <button data-dismiss aria-label="Dismiss">x</button>
      </uk-banner>`);
    expect(banner.querySelectorAll('[data-dismiss]')).toHaveLength(1);
  });
});

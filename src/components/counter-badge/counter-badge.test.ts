import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import { formatCount } from './counter-badge';

afterEach(() => document.body.replaceChildren());

describe('formatCount', () => {
  it('caps above max and hides zero', () => {
    expect(formatCount(3, 99)).toBe('3');
    expect(formatCount(99, 99)).toBe('99');
    expect(formatCount(100, 99)).toBe('99+');
    expect(formatCount(0, 99)).toBe('');
    expect(formatCount(0, 99, true)).toBe('0');
  });
});

describe('<uk-counter-badge>', () => {
  it('renders the number with an accessible name', () => {
    const b = render(
      '<uk-counter-badge count="3" label="need you"></uk-counter-badge>'
    );
    expect(b.textContent).toBe('3');
    expect(b.getAttribute('aria-label')).toBe('3 need you');
    expect(b.hidden).toBe(false);
  });

  it('shows 99+ but names the true count', () => {
    const b = render(
      '<uk-counter-badge count="240" label="unread"></uk-counter-badge>'
    );
    expect(b.textContent).toBe('99+');
    expect(b.getAttribute('aria-label')).toBe('240 unread');
  });

  it('honours max', () => {
    const b = render(
      '<uk-counter-badge count="12" max="9"></uk-counter-badge>'
    );
    expect(b.textContent).toBe('9+');
  });

  it('hides zero unless show-zero is set', () => {
    const b = render('<uk-counter-badge count="0"></uk-counter-badge>');
    expect(b.hidden).toBe(true);
    b.setAttribute('show-zero', '');
    expect(b.hidden).toBe(false);
    expect(b.textContent).toBe('0');
  });

  it('updates when count and tone change', () => {
    const b = render('<uk-counter-badge count="1"></uk-counter-badge>');
    b.setAttribute('count', '5');
    b.setAttribute('tone', 'needs');
    expect(b.textContent).toBe('5');
    expect(b.dataset.tone).toBe('needs');
    b.removeAttribute('tone');
    expect(b.dataset.tone).toBeUndefined();
  });

  it('treats junk as zero', () => {
    const b = render('<uk-counter-badge count="abc"></uk-counter-badge>');
    expect(b.hidden).toBe(true);
  });
});

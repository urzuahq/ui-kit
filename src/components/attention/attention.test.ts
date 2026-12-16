import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import type { AttentionBadge } from './attention';
import { titleWithCount } from './attention';

afterEach(() => {
  document.body.replaceChildren();
  document.title = '';
});

describe('titleWithCount', () => {
  it('adds, replaces and removes the count', () => {
    expect(titleWithCount('Inbox', 2)).toBe('(2) Inbox');
    expect(titleWithCount('(2) Inbox', 5)).toBe('(5) Inbox');
    expect(titleWithCount('(5) Inbox', 0)).toBe('Inbox');
  });
});

describe('<uk-attention-badge>', () => {
  it('says how many need you, with the shortcut', () => {
    const badge = render(`<uk-attention-badge count="2"></uk-attention-badge>`);
    const button = badge.querySelector('button') as HTMLButtonElement;
    expect(button.textContent).toMatch(/2 need you/);
    expect(button.querySelector('kbd')?.textContent).toBeTruthy();
    expect(button.hasAttribute('aria-label')).toBe(false);
    expect(button.querySelector('.uk-sr-only')?.textContent).toBe(
      '. Jump to the latest'
    );
  });

  it('says All clear at zero and does not fire', () => {
    const badge = render(`<uk-attention-badge count="0"></uk-attention-badge>`);
    let fired = 0;
    badge.addEventListener('uk-latest-needs', () => (fired += 1));
    badge.querySelector('button')?.click();
    expect(badge.textContent).toBe('All clear');
    expect(fired).toBe(0);
  });

  it('keeps the tab title count in step', () => {
    document.title = 'Agents';
    const badge = render(
      `<uk-attention-badge count="3" tab-title></uk-attention-badge>`
    ) as AttentionBadge;
    expect(document.title).toBe('(3) Agents');
    badge.count = 1;
    expect(document.title).toBe('(1) Agents');
    badge.remove();
    expect(document.title).toBe('Agents');
  });

  it('flashes once when the count goes up, not down', () => {
    const badge = render(
      `<uk-attention-badge count="1"></uk-attention-badge>`
    ) as AttentionBadge;
    const button = badge.querySelector('button') as HTMLButtonElement;
    expect(button.hasAttribute('data-flash')).toBe(false);
    badge.count = 2;
    expect(button.hasAttribute('data-flash')).toBe(true);
    button.removeAttribute('data-flash');
    badge.count = 1;
    expect(button.hasAttribute('data-flash')).toBe(false);
  });

  it('fires uk-latest-needs on click', () => {
    const badge = render(`<uk-attention-badge count="1"></uk-attention-badge>`);
    let fired = 0;
    badge.addEventListener('uk-latest-needs', () => (fired += 1));
    badge.querySelector('button')?.click();
    expect(fired).toBe(1);
  });
});

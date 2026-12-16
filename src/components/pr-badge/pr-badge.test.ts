import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import { loudestPr } from './pr-badge';

afterEach(() => document.body.replaceChildren());

describe('PrBadge', () => {
  it('shows the number and a word', () => {
    const badge = render(
      '<uk-pr-badge number="412" state="failing"></uk-pr-badge>'
    );
    expect(badge.textContent).toBe('#412failing');
    expect(badge.dataset.pr).toBe('failing');
    expect(badge.getAttribute('aria-label')).toBe('PR #412: checks failing');
  });

  it('summarises several PRs by the loudest', () => {
    const badge = render(
      `<uk-pr-badge prs='[{"number":1,"state":"merged"},{"number":2,"state":"pending"},{"number":3,"state":"ready"}]'></uk-pr-badge>`
    );
    expect(badge.textContent).toBe('3 PRs1 pending');
    expect(badge.dataset.pr).toBe('pending');
  });

  it('ranks failing above everything', () => {
    expect(
      loudestPr([
        { number: 1, state: 'ready' },
        { number: 2, state: 'failing' },
      ])?.number
    ).toBe(2);
  });
});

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

  it('labels needs-your-approval apart from changes requested', () => {
    document.body.innerHTML =
      '<uk-pr-badge number="7" state="approval"></uk-pr-badge><uk-pr number="8" state="changes"></uk-pr>';
    const [a, b] = document.body.children;
    expect(a?.textContent).toContain('needs approval');
    expect(a?.getAttribute('aria-label')).toBe('PR #7: needs your approval');
    expect(b?.textContent).toContain('changes');
    expect(b?.classList.contains('uk-pr')).toBe(true);
  });
});

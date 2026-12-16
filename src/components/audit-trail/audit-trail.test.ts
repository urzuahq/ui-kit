import { describe, expect, it } from 'vitest';

import { auditRow } from './audit-trail';

const at = new Date(2026, 11, 16, 14, 2);

describe('auditRow', () => {
  it('shows when, who, decision, what and how', () => {
    const row = auditRow({
      at,
      by: 'you',
      decision: 'allow-once',
      what: 'pnpm db:migrate',
      agent: 'billing-worker',
      via: 'key',
    });
    expect(row.querySelector('time')?.textContent).toBe('14:02');
    expect(row.querySelector('.uk-chip')?.textContent).toBe('Allowed once');
    expect(row.querySelector('.uk-chip')?.getAttribute('data-tone')).toBe(
      'done'
    );
    expect(row.querySelector('.uk-audit__via')?.textContent).toBe(
      'via key · billing-worker'
    );
  });

  it('names the rule when a policy decided', () => {
    const row = auditRow({
      at,
      by: 'rule',
      decision: 'always-allow',
      what: 'pnpm test api',
      via: 'pnpm test *',
    });
    expect(row.querySelector('.uk-audit__via')?.textContent).toBe(
      'by rule pnpm test *'
    );
  });

  it('counts batches', () => {
    const row = auditRow({
      at,
      by: 'you',
      decision: 'batch-allow',
      what: 'pnpm test *',
      count: 4,
      via: 'hold',
    });
    expect(row.querySelector('.uk-chip')?.textContent).toBe('Allowed batch ×4');
  });

  it('keeps command entries free of a kind label', () => {
    const row = auditRow({ at, by: 'you', decision: 'deny', what: 'rm -rf /' });
    expect(row.querySelector('.uk-audit__kind')).toBeNull();
    expect(row.hasAttribute('data-kind')).toBe(false);
  });

  it('labels the kind and shows the subject of another approval', () => {
    const row = auditRow({
      at,
      by: 'you',
      decision: 'allow-once',
      kind: 'merge',
      subject: 'acme/api#142',
      via: 'click',
    });
    expect(row.querySelector('.uk-audit__kind')?.textContent).toBe('PR merge');
    expect(row.dataset.kind).toBe('merge');
    expect(row.querySelector('.uk-audit__what')?.textContent).toBe(
      'acme/api#142'
    );
  });
});

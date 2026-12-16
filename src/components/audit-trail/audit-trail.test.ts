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
});

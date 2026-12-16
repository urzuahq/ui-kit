import { el } from '../../core/dom';
import type { Decision } from '../approval-card/approval-card';

export type AuditDecision = Decision | 'batch-allow' | 'expired';

export interface AuditEntry {
  at: Date;
  /** Who decided: a person, or "rule" for a standing policy. */
  by: string;
  decision: AuditDecision;
  /** The exact input that was decided on. */
  what: string;
  /** The agent that asked. */
  agent?: string;
  /** How: "hold", "key", "click", or a rule pattern when a policy decided. */
  via?: string;
  /** Number of requests a batch covered. */
  count?: number;
}

export const AUDIT_LABEL: Record<AuditDecision, string> = {
  deny: 'Denied',
  'allow-once': 'Allowed once',
  'always-allow': 'Always allowed',
  bypass: 'Bypassed',
  'batch-allow': 'Allowed batch',
  expired: 'Expired',
};

export const AUDIT_TONE: Record<AuditDecision, string> = {
  deny: 'muted',
  'allow-once': 'done',
  'always-allow': 'merged',
  bypass: 'error',
  'batch-allow': 'done',
  expired: 'muted',
};

function clock(at: Date): string {
  return at.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/** Builds one `.uk-audit__row`; append it to a `ul.uk-audit`. */
export function auditRow(entry: AuditEntry): HTMLLIElement {
  const label =
    entry.count && entry.count > 1
      ? `${AUDIT_LABEL[entry.decision]} ×${entry.count}`
      : AUDIT_LABEL[entry.decision];
  const via = el('span', { class: 'uk-audit__via' });
  if (entry.via && /[\s*]/.test(entry.via)) {
    via.append('by rule ', el('code', {}, entry.via));
  } else if (entry.via) {
    via.append(`via ${entry.via}`);
  }
  if (entry.agent) via.append(`${entry.via ? ' · ' : ''}${entry.agent}`);
  return el(
    'li',
    { class: 'uk-audit__row', 'data-decision': entry.decision },
    el(
      'time',
      { class: 'uk-audit__time', datetime: entry.at.toISOString() },
      clock(entry.at)
    ),
    el('span', { class: 'uk-audit__who' }, entry.by),
    el(
      'span',
      { class: 'uk-chip', 'data-tone': AUDIT_TONE[entry.decision] },
      label
    ),
    el('span', { class: 'uk-audit__what', title: entry.what }, entry.what),
    via
  );
}

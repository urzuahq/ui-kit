import { define, el } from '../../core/dom';
import { parseSince } from '../../core/time';
import { loudestState, stateInfo } from '../../states';
import { groupSessions } from '../session-list/group';

export interface HubSession {
  id: string;
  title: string;
  state: string;
  /** When it entered this state: epoch ms, ISO date, or "-90" seconds ago. */
  since?: string | number | null;
}

export interface HubSummary {
  waiting: number;
  /** The first waiting session (oldest), or the first session at all. */
  lead: HubSession | null;
  /** Sessions in display order, needs-you first. */
  ordered: HubSession[];
  tone: string;
  label: string;
}

const PIPS = 8;

export function summariseHub(
  sessions: readonly HubSession[],
  now = Date.now()
): HubSummary {
  const withSince = sessions.map(s => ({
    ...s,
    since:
      typeof s.since === 'number' ? s.since : parseSince(s.since ?? null, now),
  }));
  const groups = groupSessions(withSince);
  const ordered = groups.flatMap(g => g.items);
  const needs = groups.find(g => g.id === 'needs')?.items ?? [];
  const loudest = loudestState(sessions.map(s => s.state));
  const tone = loudest ? stateInfo(loudest).tone : 'idle';
  const working = ordered.filter(
    s => stateInfo(s.state).section === 'working'
  ).length;
  let label = 'All clear';
  if (needs.length) label = needs.length === 1 ? 'Needs you' : 'Need you';
  else if (working) label = 'Working';
  else if (!sessions.length) label = 'No sessions';
  return {
    waiting: needs.length,
    lead: needs[0] ?? ordered[0] ?? null,
    ordered,
    tone: needs.length
      ? tone
      : working
        ? 'working'
        : sessions.length
          ? 'done'
          : 'idle',
    label,
  };
}

/**
 * `<uk-hub-tile sessions='[...]'>`: a button that opens the first waiting
 * session (`uk-open`). Shows the working count when nothing is waiting.
 */
export class HubTile extends HTMLElement {
  static observedAttributes = ['sessions'];
  private button = el('button', { class: 'uk-hub', type: 'button' });

  connectedCallback(): void {
    if (!this.contains(this.button)) {
      this.replaceChildren(this.button);
      this.button.addEventListener('click', this.onClick);
    }
    this.renderTile();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.renderTile();
  }

  get sessions(): HubSession[] {
    try {
      const parsed: unknown = JSON.parse(this.getAttribute('sessions') ?? '[]');
      return Array.isArray(parsed) ? (parsed as HubSession[]) : [];
    } catch {
      return [];
    }
  }

  set sessions(value: HubSession[]) {
    this.setAttribute('sessions', JSON.stringify(value));
  }

  get summary(): HubSummary {
    return summariseHub(this.sessions);
  }

  private renderTile(): void {
    const s = this.summary;
    const working = s.ordered.filter(
      x => stateInfo(x.state).section === 'working'
    ).length;
    const count = s.waiting || working || s.ordered.length;
    const pips: Node[] = s.ordered.slice(0, PIPS).map(x =>
      el('span', {
        class: 'uk-glyph uk-hub__pip',
        'data-state': stateInfo(x.state).id,
        'aria-hidden': 'true',
      })
    );
    for (let i = pips.length; i < PIPS; i += 1) {
      pips.push(
        el('span', { class: 'uk-hub__pip--empty', 'aria-hidden': 'true' })
      );
    }
    if (s.ordered.length > PIPS) {
      pips.push(
        el('span', { class: 'uk-hub__more' }, `+${s.ordered.length - PIPS}`)
      );
    }
    this.button.dataset.tone = s.tone;
    this.button.replaceChildren(
      el('span', { class: 'uk-hub__label' }, s.label),
      el(
        'span',
        { class: 'uk-hub__count' },
        s.ordered.length ? String(count) : '0'
      ),
      el(
        'span',
        { class: 'uk-hub__lead' },
        s.lead
          ? `${s.lead.title} · ${stateInfo(s.lead.state).label}`
          : 'Nothing running'
      ),
      el('span', { class: 'uk-hub__pips' }, ...pips)
    );
    const lead = s.lead
      ? ` Oldest: ${s.lead.title}, ${stateInfo(s.lead.state).label}.`
      : '';
    this.button.setAttribute(
      'aria-label',
      s.waiting
        ? `${s.waiting} ${s.label.toLowerCase()}.${lead} Open it.`
        : `${s.label}. ${count} sessions.${lead}`
    );
  }

  private onClick = (): void => {
    const lead = this.summary.lead;
    if (lead)
      this.dispatchEvent(
        new CustomEvent('uk-open', { bubbles: true, detail: { id: lead.id } })
      );
  };
}

define('uk-hub-tile', HubTile);

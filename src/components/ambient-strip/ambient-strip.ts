import { define, el } from '../../core/dom';
import { stateInfo } from '../../states';
import { countSessions } from '../session-list/group';

export interface AmbientSession {
  id: string;
  title: string;
  state: string;
}

const PEEK_DELAY = 400;

/** "2 need you · 3 working", or "4 working" when that's all there is. */
export function ambientSummary(sessions: readonly AmbientSession[]): string {
  const c = countSessions(sessions.map(s => ({ ...s, since: null })));
  const parts: string[] = [];
  if (c.needs) parts.push(`${c.needs} need${c.needs === 1 ? 's' : ''} you`);
  if (c.review) parts.push(`${c.review} to review`);
  if (c.working) parts.push(`${c.working} working`);
  if (!parts.length) parts.push(c.total ? `${c.total} idle` : 'No sessions');
  return parts.join(' · ');
}

export function allWorking(sessions: readonly AmbientSession[]): boolean {
  return (
    sessions.length > 0 &&
    sessions.every(s => stateInfo(s.state).section === 'working')
  );
}

/**
 * `<uk-ambient-strip sessions='[{"id":"a","title":"billing-worker","state":"working"}]' [edge]>`.
 * Loudest states first, at most 12 glyphs. Clicking a peek row fires `uk-open`.
 */
export class AmbientStrip extends HTMLElement {
  static observedAttributes = ['sessions'];
  private peekTimer: ReturnType<typeof setTimeout> | null = null;
  private peek = el('ul', { class: 'uk-ambient__peek', hidden: '' });

  connectedCallback(): void {
    this.classList.add('uk-ambient');
    if (this.hasAttribute('edge')) this.classList.add('uk-ambient--edge');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    if (!this.getAttribute('role')) this.setAttribute('role', 'status');
    this.renderStrip();
    this.addEventListener('pointerenter', this.schedulePeek);
    this.addEventListener('pointerleave', this.hidePeek);
    this.addEventListener('focusin', this.schedulePeek);
    this.addEventListener('focusout', this.onFocusOut);
    this.addEventListener('keydown', this.onKeyDown);
    this.addEventListener('click', this.onClick);
  }

  disconnectedCallback(): void {
    this.hidePeek();
    this.removeEventListener('pointerenter', this.schedulePeek);
    this.removeEventListener('pointerleave', this.hidePeek);
    this.removeEventListener('focusin', this.schedulePeek);
    this.removeEventListener('focusout', this.onFocusOut);
    this.removeEventListener('keydown', this.onKeyDown);
    this.removeEventListener('click', this.onClick);
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.renderStrip();
  }

  get sessions(): AmbientSession[] {
    try {
      const parsed: unknown = JSON.parse(this.getAttribute('sessions') ?? '[]');
      return Array.isArray(parsed) ? (parsed as AmbientSession[]) : [];
    } catch {
      return [];
    }
  }

  set sessions(value: AmbientSession[]) {
    this.setAttribute('sessions', JSON.stringify(value));
  }

  get peekOpen(): boolean {
    return !this.peek.hidden;
  }

  private renderStrip(): void {
    const sessions = [...this.sessions].sort(
      (a, b) => stateInfo(a.state).precedence - stateInfo(b.state).precedence
    );
    const summary = ambientSummary(sessions);
    const needs = sessions.filter(
      s => stateInfo(s.state).section === 'needs'
    ).length;
    const parts: Node[] = [];
    if (allWorking(sessions)) {
      parts.push(
        el('span', { class: 'uk-ambient__bar', 'aria-hidden': 'true' })
      );
    } else {
      parts.push(
        el(
          'span',
          { class: 'uk-ambient__dots', 'aria-hidden': 'true' },
          ...sessions.slice(0, 12).map(s =>
            el('span', {
              class: 'uk-glyph',
              'data-state': stateInfo(s.state).id,
              title: `${s.title}: ${stateInfo(s.state).label}`,
            })
          )
        )
      );
      if (needs)
        parts.push(
          el(
            'span',
            { class: 'uk-ambient__count', 'aria-hidden': 'true' },
            String(needs)
          )
        );
    }
    parts.push(
      el(
        'span',
        {
          class: this.hasAttribute('compact')
            ? 'uk-sr-only'
            : 'uk-ambient__summary',
        },
        summary
      )
    );
    this.peek.replaceChildren(
      ...sessions.map(s =>
        el(
          'li',
          { 'data-id': s.id },
          el('span', {}, s.title),
          el(
            'span',
            { class: 'uk-state', 'data-tone': stateInfo(s.state).tone },
            el('span', {
              class: 'uk-glyph',
              'data-state': stateInfo(s.state).id,
              'aria-hidden': 'true',
            }),
            el('span', { class: 'uk-state__label' }, stateInfo(s.state).label)
          )
        )
      )
    );
    this.dataset.allWorking = String(allWorking(sessions));
    this.replaceChildren(...parts, this.peek);
  }

  private schedulePeek = (): void => {
    if (this.peekTimer || this.peekOpen) return;
    this.peekTimer = setTimeout(() => {
      this.peekTimer = null;
      this.peek.hidden = false;
    }, PEEK_DELAY);
  };

  private hidePeek = (): void => {
    if (this.peekTimer) clearTimeout(this.peekTimer);
    this.peekTimer = null;
    this.peek.hidden = true;
  };

  private onFocusOut = (event: FocusEvent): void => {
    if (
      event.relatedTarget instanceof Node &&
      this.contains(event.relatedTarget)
    )
      return;
    this.hidePeek();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && this.peekOpen) {
      event.preventDefault();
      this.hidePeek();
    }
  };

  private onClick = (event: Event): void => {
    const row = (event.target as Element).closest<HTMLElement>(
      '.uk-ambient__peek li[data-id]'
    );
    if (row?.dataset.id) {
      this.dispatchEvent(
        new CustomEvent('uk-open', {
          bubbles: true,
          detail: { id: row.dataset.id },
        })
      );
    }
  };
}

define('uk-ambient-strip', AmbientStrip);

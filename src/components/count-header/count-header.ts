import { define, el } from '../../core/dom';
import type { SessionCounts } from '../session-list/group';

const LABELS: {
  key: keyof Omit<SessionCounts, 'total'>;
  text: (n: number) => string;
  tone?: string;
}[] = [
  {
    key: 'needs',
    text: n => (n === 1 ? 'needs you' : 'need you'),
    tone: 'needs',
  },
  { key: 'review', text: () => 'to review' },
  { key: 'working', text: () => 'working' },
  { key: 'completed', text: () => 'done' },
];

/**
 * `<uk-count-header for="inbox">` renders the counts of a `<uk-session-list>`
 * and toggles its `filter`. Zero counts are left out.
 */
export class CountHeader extends HTMLElement {
  private counts: SessionCounts | null = null;

  connectedCallback(): void {
    this.classList.add('uk-counts');
    if (!this.getAttribute('aria-label'))
      this.setAttribute('aria-label', 'Filter sessions');
    document.addEventListener('uk-counts', this.onCounts);
    this.addEventListener('click', this.onClick);
    const list = this.list();
    if (list && 'counts' in list) {
      this.counts = (list as unknown as { counts: SessionCounts }).counts;
      this.render();
    }
  }

  disconnectedCallback(): void {
    document.removeEventListener('uk-counts', this.onCounts);
    this.removeEventListener('click', this.onClick);
  }

  private list(): HTMLElement | null {
    const id = this.getAttribute('for');
    return id ? document.getElementById(id) : null;
  }

  private onCounts = (event: Event): void => {
    if (event.target !== this.list()) return;
    this.counts = (event as CustomEvent<SessionCounts>).detail;
    this.render();
  };

  private onClick = (event: Event): void => {
    const button = (event.target as Element).closest<HTMLElement>(
      '[data-filter]'
    );
    const list = this.list();
    if (!button || !list) return;
    const next = button.dataset.filter ?? '';
    if (list.getAttribute('filter') === next) list.removeAttribute('filter');
    else list.setAttribute('filter', next);
    this.render();
  };

  private render(): void {
    if (!this.counts) return;
    const active = this.list()?.getAttribute('filter');
    const parts: Node[] = [];
    for (const { key, text, tone } of LABELS) {
      const n = this.counts[key];
      if (!n) continue;
      const button = el(
        'button',
        {
          class: 'uk-count',
          type: 'button',
          'data-filter': key,
          'aria-pressed': String(active === key),
        },
        el('b', {}, String(n)),
        text(n)
      );
      if (tone) button.dataset.tone = tone;
      parts.push(
        button,
        el('span', { class: 'uk-counts__sep', 'aria-hidden': 'true' }, '·')
      );
    }
    if (parts.length === 0) parts.push(document.createTextNode('Nothing here'));
    this.replaceChildren(...parts);
  }
}

define('uk-count-header', CountHeader);

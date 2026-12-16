import { define, el } from '../../core/dom';

export type PrState =
  | 'failing'
  | 'changes'
  | 'approval'
  | 'pending'
  | 'ready'
  | 'draft'
  | 'merged'
  | 'closed';

export interface PrRef {
  number: number;
  state: PrState;
  url?: string;
}

/** Most attention-worthy first: a group shows the loudest. */
export const PR_ORDER: readonly PrState[] = [
  'failing',
  'changes',
  'approval',
  'pending',
  'ready',
  'draft',
  'merged',
  'closed',
];

export const PR_LABEL: Record<PrState, string> = {
  failing: 'checks failing',
  changes: 'changes requested',
  approval: 'needs your approval',
  pending: 'checks running',
  ready: 'ready to merge',
  draft: 'draft',
  merged: 'merged',
  closed: 'closed',
};

const SHORT: Record<PrState, string> = {
  failing: 'failing',
  changes: 'changes',
  approval: 'needs approval',
  pending: 'pending',
  ready: 'ready',
  draft: 'draft',
  merged: 'merged',
  closed: 'closed',
};

export function loudestPr(prs: readonly PrRef[]): PrRef | null {
  return (
    [...prs].sort(
      (a, b) => PR_ORDER.indexOf(a.state) - PR_ORDER.indexOf(b.state)
    )[0] ?? null
  );
}

/**
 * `<uk-pr-badge number="412" state="failing" href="…">` or, for several,
 * `prs='[{"number":412,"state":"failing"},{"number":413,"state":"ready"}]'`
 * which renders "3 PRs · 1 failing" tinted by the loudest. `state="approval"`
 * reads "needs approval": the PR waits on the viewer, unlike `changes`, which
 * waits on the author.
 */
export class PrBadge extends HTMLElement {
  static observedAttributes = ['number', 'state', 'prs', 'href'];

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.render();
  }

  private prs(): PrRef[] {
    const raw = this.getAttribute('prs');
    if (raw) {
      try {
        return (JSON.parse(raw) as PrRef[]).filter(p =>
          PR_ORDER.includes(p.state)
        );
      } catch {
        return [];
      }
    }
    const number = Number(this.getAttribute('number'));
    const state = (this.getAttribute('state') ?? 'pending') as PrState;
    return number
      ? [{ number, state, url: this.getAttribute('href') ?? undefined }]
      : [];
  }

  private render(): void {
    const prs = this.prs();
    const top = loudestPr(prs);
    this.classList.add('uk-pr');
    if (!top) {
      this.replaceChildren();
      return;
    }
    this.dataset.pr = top.state;
    if (prs.length === 1) {
      this.replaceChildren(
        el('span', { class: 'uk-pr__num' }, `#${top.number}`),
        el('span', { class: 'uk-pr__state' }, SHORT[top.state])
      );
      this.title = `PR #${top.number}: ${PR_LABEL[top.state]}`;
    } else {
      const same = prs.filter(p => p.state === top.state).length;
      this.replaceChildren(
        el('span', { class: 'uk-pr__num' }, `${prs.length} PRs`),
        el('span', { class: 'uk-pr__state' }, `${same} ${SHORT[top.state]}`)
      );
      this.title = prs
        .map(p => `#${p.number}: ${PR_LABEL[p.state]}`)
        .join('\n');
    }
    this.setAttribute('aria-label', this.title.replaceAll('\n', ', '));
  }
}

/**
 * `<uk-pr number="412" state="failing">`: the same badge under the name of its
 * `.uk-pr` class, for PR lists and review queues.
 */
export class Pr extends PrBadge {}

define('uk-pr-badge', PrBadge);
define('uk-pr', Pr);

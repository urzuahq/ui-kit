import { define, el, isTyping } from '../../core/dom';
import { matches } from '../../core/keys';

export type Decision = 'deny' | 'allow-once' | 'always-allow' | 'bypass';

export interface DecisionDetail {
  decision: Decision;
  by: string;
  at: Date;
}

const LOCK_MS = 500;

const KEYS: Partial<Record<Decision, string>> = {
  deny: 'n',
  'allow-once': 'enter',
  'always-allow': 'mod+enter',
};

const PAST: Record<Decision, string> = {
  deny: 'Denied',
  'allow-once': 'Allowed once',
  'always-allow': 'Always allowed',
  bypass: 'Bypassed',
};

function clock(at: Date): string {
  return at.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/**
 * `<uk-approval-card class="uk-approval" data-kind="permission" by="you">`.
 * Buttons carry `data-decision`; include only the ones the agent supports.
 * Ignores input for 500ms after it appears, then collapses to
 * "Submitted · Allowed once by you, 14:02" and fires `uk-decision`.
 * Bypass has no shortcut on purpose.
 */
export class ApprovalCard extends HTMLElement {
  private lockTimer: ReturnType<typeof setTimeout> | null = null;
  private submitted = el('p', {
    class: 'uk-approval__submitted',
    hidden: '',
    role: 'status',
  });

  connectedCallback(): void {
    this.classList.add('uk-approval');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    if (!this.getAttribute('role')) this.setAttribute('role', 'group');
    if (!this.contains(this.submitted)) this.append(this.submitted);
    if (!this.hasAttribute('data-decided')) {
      this.dataset.locked = '';
      this.lockTimer = setTimeout(() => delete this.dataset.locked, LOCK_MS);
    }
    this.addEventListener('click', this.onClick);
    this.addEventListener('keydown', this.onKeyDown);
  }

  disconnectedCallback(): void {
    if (this.lockTimer) clearTimeout(this.lockTimer);
    this.removeEventListener('click', this.onClick);
    this.removeEventListener('keydown', this.onKeyDown);
  }

  get locked(): boolean {
    return this.hasAttribute('data-locked');
  }

  /** Records a decision. Returns false while locked, already decided, or unsupported. */
  decide(decision: Decision): boolean {
    if (this.locked || this.hasAttribute('data-decided')) return false;
    const button = this.querySelector<HTMLButtonElement>(
      `[data-decision="${decision}"]`
    );
    if (!button || button.disabled) return false;
    const detail: DecisionDetail = {
      decision,
      by: this.getAttribute('by') ?? 'you',
      at: new Date(),
    };
    const go = this.dispatchEvent(
      new CustomEvent<DecisionDetail>('uk-decision', {
        bubbles: true,
        cancelable: true,
        detail,
      })
    );
    if (!go) return false;
    this.dataset.decided = decision;
    this.submitted.hidden = false;
    this.submitted.textContent = `Submitted · ${PAST[decision]} by ${detail.by}, ${clock(detail.at)}`;
    return true;
  }

  private onClick = (event: Event): void => {
    const button = (event.target as Element).closest<HTMLElement>(
      '[data-decision]'
    );
    if (button?.dataset.decision)
      this.decide(button.dataset.decision as Decision);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || isTyping(event)) return;
    if ((event.target as Element).closest('button') && event.key === 'Enter')
      return;
    for (const [decision, combo] of Object.entries(KEYS)) {
      if (combo && matches(event, combo)) {
        event.preventDefault();
        this.decide(decision as Decision);
        return;
      }
    }
  };
}

define('uk-approval-card', ApprovalCard);

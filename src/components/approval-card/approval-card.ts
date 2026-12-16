import { define, el, isTyping } from '../../core/dom';
import { matches, pushEscape } from '../../core/keys';
import type { PolicyRule } from '../policy/pattern';
import {
  commandPattern,
  describeMatches,
  kindLabel,
  readPolicy,
  subjectPattern,
} from '../policy/pattern';

export type Decision = 'deny' | 'allow-once' | 'always-allow' | 'bypass';

export interface DecisionDetail {
  decision: Decision;
  by: string;
  at: Date;
  /** The rule an "Always allow" creates, when the card has a `.uk-policy` preview. */
  policy?: PolicyRule;
  /** What is being approved: "command", "merge", "deploy", "status" or any word. */
  kind: string;
  /** The target the rule is derived from. */
  subject: string;
  /** "hold" when a hold-to-confirm button decided. */
  via?: 'hold' | 'key' | 'click';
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
 *
 * Cards approve commands unless told otherwise. Set `data-subject-kind`
 * ("merge", "deploy", "status", or any word) and `data-subject` (the target,
 * e.g. "acme/api#142") for other approvals: no `.uk-code` is needed, "Always
 * allow" suggests a pattern from the subject and adds `kind` to the rule, any
 * empty `[data-subject-kind-label]` is filled with the kind's name, and the
 * submitted line names the kind.
 *
 * With a hidden `.uk-policy` inside, the first "Always allow" opens the rule
 * preview instead of deciding; the second creates that rule. A decision
 * button wrapped in `<uk-hold-button>` only decides when held.
 */
export class ApprovalCard extends HTMLElement {
  private lockTimer: ReturnType<typeof setTimeout> | null = null;
  private popEscape: (() => void) | null = null;
  private shown = false;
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
    // The command scrolls when long, so keyboard users must be able to reach it.
    for (const code of this.querySelectorAll<HTMLElement>('.uk-code')) {
      if (!code.hasAttribute('tabindex')) code.tabIndex = 0;
      if (!code.hasAttribute('aria-label'))
        code.setAttribute('aria-label', kindLabel(this.subjectKind));
    }
    for (const label of this.querySelectorAll('[data-subject-kind-label]')) {
      if (!label.textContent?.trim())
        label.textContent = kindLabel(this.subjectKind);
    }
    // Only the first appearance locks: a list moving the card must not lock it again.
    if (!this.shown && !this.hasAttribute('data-decided')) {
      this.shown = true;
      this.setLocked(true);
      this.lockTimer = setTimeout(() => this.setLocked(false), LOCK_MS);
    }
    this.preparePolicy();
    this.addEventListener('click', this.onClick);
    this.addEventListener('keydown', this.onKeyDown);
    this.addEventListener('uk-hold', this.onHold);
    this.addEventListener('input', this.onPolicyInput);
  }

  private setLocked(on: boolean): void {
    if (on) this.dataset.locked = '';
    else delete this.dataset.locked;
    for (const button of this.querySelectorAll<HTMLElement>(
      '.uk-approval__actions button'
    )) {
      if (on) button.setAttribute('aria-disabled', 'true');
      else button.removeAttribute('aria-disabled');
    }
  }

  disconnectedCallback(): void {
    // A move reconnects at once; keep the rule being edited unless the card is really gone.
    queueMicrotask(() => {
      if (this.isConnected) return;
      this.shown = false;
      if (this.lockTimer) clearTimeout(this.lockTimer);
      this.lockTimer = null;
      this.setLocked(false);
      this.closePolicy();
    });
    this.removeEventListener('click', this.onClick);
    this.removeEventListener('keydown', this.onKeyDown);
    this.removeEventListener('uk-hold', this.onHold);
    this.removeEventListener('input', this.onPolicyInput);
  }

  get subjectKind(): string {
    return this.dataset.subjectKind?.trim().toLowerCase() || 'command';
  }

  get subject(): string {
    return (
      this.dataset.subject ??
      this.querySelector('.uk-code')?.textContent ??
      ''
    ).trim();
  }

  get policy(): HTMLElement | null {
    return this.querySelector('.uk-policy');
  }

  get policyOpen(): boolean {
    return this.hasAttribute('data-policy-open');
  }

  private preparePolicy(): void {
    const policy = this.policy;
    if (!policy) return;
    const pattern = policy.querySelector<HTMLInputElement>(
      'input[name="pattern"]'
    );
    if (pattern && !pattern.value)
      pattern.value =
        this.subjectKind === 'command'
          ? commandPattern(this.subject)
          : subjectPattern(this.subject);
    this.updateMatches();
  }

  private updateMatches(): void {
    const policy = this.policy;
    const out = policy?.querySelector('.uk-policy__matches');
    if (!policy || !out) return;
    let samples: string[] = [];
    try {
      const parsed: unknown = JSON.parse(policy.dataset.samples ?? '[]');
      if (Array.isArray(parsed)) samples = parsed.map(String);
    } catch {
      samples = [];
    }
    out.textContent = describeMatches(
      readPolicy(policy).pattern,
      samples,
      this.subjectKind === 'command' ? 'command' : 'request'
    );
  }

  private openPolicy(): void {
    const policy = this.policy;
    if (!policy) return;
    policy.hidden = false;
    this.dataset.policyOpen = '';
    policy.querySelector<HTMLInputElement>('input[name="pattern"]')?.focus();
    this.popEscape = pushEscape(() => {
      this.closePolicy();
      this.focus();
      return true;
    });
  }

  private closePolicy(): void {
    this.popEscape?.();
    this.popEscape = null;
    if (!this.policyOpen) return;
    delete this.dataset.policyOpen;
    const policy = this.policy;
    if (policy) policy.hidden = true;
  }

  get locked(): boolean {
    return this.hasAttribute('data-locked');
  }

  /** Records a decision. Returns false while locked, already decided, or unsupported. */
  decide(decision: Decision, via: DecisionDetail['via'] = 'click'): boolean {
    if (this.locked || this.hasAttribute('data-decided')) return false;
    const button = this.querySelector<HTMLButtonElement>(
      `[data-decision="${decision}"]`
    );
    if (!button || button.disabled) return false;
    if (via !== 'hold' && button.closest('uk-hold-button')) return false;
    const policy = this.policy;
    if (decision === 'always-allow' && policy && !this.policyOpen) {
      this.openPolicy();
      return false;
    }
    const detail: DecisionDetail = {
      decision,
      by: this.getAttribute('by') ?? 'you',
      at: new Date(),
      kind: this.subjectKind,
      subject: this.subject,
      via,
    };
    if (decision === 'always-allow' && policy) {
      detail.policy = readPolicy(policy);
      if (this.dataset.subjectKind) detail.policy.kind ||= detail.kind;
      if (!detail.policy.pattern.trim()) return false;
    }
    const go = this.dispatchEvent(
      new CustomEvent<DecisionDetail>('uk-decision', {
        bubbles: true,
        cancelable: true,
        detail,
      })
    );
    if (!go) return false;
    this.closePolicy();
    this.dataset.decided = decision;
    this.submitted.hidden = false;
    const rule = detail.policy ? ` · rule ${detail.policy.pattern}` : '';
    const kind = this.dataset.subjectKind ? `${kindLabel(detail.kind)} · ` : '';
    this.submitted.textContent = `Submitted · ${kind}${PAST[decision]} by ${detail.by}, ${clock(detail.at)}${rule}`;
    return true;
  }

  private onClick = (event: Event): void => {
    const button = (event.target as Element).closest<HTMLElement>(
      '[data-decision]'
    );
    if (button?.dataset.decision)
      this.decide(button.dataset.decision as Decision);
  };

  private onHold = (event: Event): void => {
    const button = (event.target as Element).querySelector<HTMLElement>(
      '[data-decision]'
    );
    if (button?.dataset.decision)
      this.decide(button.dataset.decision as Decision, 'hold');
  };

  private onPolicyInput = (event: Event): void => {
    if ((event.target as Element).closest('.uk-policy')) this.updateMatches();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    const typing = isTyping(event);
    if ((event.target as Element).closest('button') && event.key === 'Enter')
      return;
    for (const [decision, combo] of Object.entries(KEYS)) {
      // Only modifier combos work from the rule's text field.
      if (typing && !combo?.includes('mod')) continue;
      if (combo && matches(event, combo)) {
        event.preventDefault();
        this.decide(decision as Decision, 'key');
        return;
      }
    }
  };
}

define('uk-approval-card', ApprovalCard);

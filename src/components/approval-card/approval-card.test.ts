import './approval-card';
import '../hold-button/hold-button';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { ApprovalCard, DecisionDetail } from './approval-card';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 16, 14, 2));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(): ApprovalCard {
  render(`
    <uk-approval-card data-kind="permission">
      <header class="uk-approval__head"><span class="uk-approval__kind">Permission</span></header>
      <div class="uk-approval__actions">
        <button data-decision="deny">Deny</button>
        <button data-decision="allow-once">Allow once</button>
        <button data-decision="bypass">Bypass</button>
      </div>
    </uk-approval-card>`);
  return document.querySelector('uk-approval-card') as ApprovalCard;
}

const press = (el: Element, init: KeyboardEventInit): void => {
  el.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  );
};

describe('<uk-approval-card>', () => {
  it('ignores input while locked', () => {
    const card = mount();
    expect(card.locked).toBe(true);
    press(card, { key: 'Enter', code: 'Enter' });
    expect(card.hasAttribute('data-decided')).toBe(false);
    vi.advanceTimersByTime(500);
    expect(card.locked).toBe(false);
  });

  it('decides by key and collapses with who and when', () => {
    const card = mount();
    const seen: string[] = [];
    card.addEventListener('uk-decision', e =>
      seen.push((e as CustomEvent).detail.decision)
    );
    vi.advanceTimersByTime(500);
    press(card, { key: 'Enter', code: 'Enter' });
    expect(seen).toEqual(['allow-once']);
    expect(card.dataset.decided).toBe('allow-once');
    expect(card.textContent).toContain(
      'Submitted · Allowed once by you, 14:02'
    );
  });

  it('only offers decisions that have a button', () => {
    const card = mount();
    vi.advanceTimersByTime(500);
    expect(card.decide('always-allow')).toBe(false);
    press(card, { key: 'Enter', code: 'Enter', ctrlKey: true });
    expect(card.hasAttribute('data-decided')).toBe(false);
  });

  it('decides once', () => {
    const card = mount();
    vi.advanceTimersByTime(500);
    expect(card.decide('deny')).toBe(true);
    expect(card.decide('bypass')).toBe(false);
    expect(card.dataset.decided).toBe('deny');
  });

  it('lets a listener cancel the decision', () => {
    const card = mount();
    vi.advanceTimersByTime(500);
    card.addEventListener('uk-decision', e => e.preventDefault());
    expect(card.decide('deny')).toBe(false);
    expect(card.hasAttribute('data-decided')).toBe(false);
  });

  describe('always allow with a policy preview', () => {
    function mountPolicy(): ApprovalCard {
      render(`
        <uk-approval-card>
          <pre class="uk-code">pnpm db:migrate --env staging</pre>
          <fieldset class="uk-policy" hidden data-samples='["pnpm db:migrate --env prod","pnpm test"]'>
            <input name="pattern">
            <select name="scope"><option value="agent">agent</option></select>
            <p class="uk-policy__matches"></p>
          </fieldset>
          <div class="uk-approval__actions">
            <button data-decision="allow-once">Allow once</button>
            <button data-decision="always-allow">Always allow</button>
            <uk-hold-button><button data-decision="bypass">Bypass</button></uk-hold-button>
          </div>
        </uk-approval-card>`);
      const card = document.querySelector('uk-approval-card') as ApprovalCard;
      vi.advanceTimersByTime(500);
      return card;
    }

    it('suggests a pattern and shows what else it matches', () => {
      const card = mountPolicy();
      expect(
        card.querySelector<HTMLInputElement>('[name=pattern]')?.value
      ).toBe('pnpm db:migrate *');
      expect(card.querySelector('.uk-policy__matches')?.textContent).toBe(
        'Also matches 1 of 2 recent commands: pnpm db:migrate --env prod'
      );
      const input = card.querySelector('[name=pattern]') as HTMLInputElement;
      input.value = 'pnpm *';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(card.querySelector('.uk-policy__matches')?.textContent).toMatch(
        /^Also matches 2 of 2/
      );
    });

    it('opens the preview first, then saves the rule', () => {
      const card = mountPolicy();
      let detail: DecisionDetail | undefined;
      card.addEventListener(
        'uk-decision',
        e => (detail = (e as CustomEvent<DecisionDetail>).detail)
      );
      expect(card.decide('always-allow')).toBe(false);
      expect(card.policyOpen).toBe(true);
      expect(card.policy?.hidden).toBe(false);
      expect(card.decide('always-allow')).toBe(true);
      expect(detail?.policy).toEqual({
        pattern: 'pnpm db:migrate *',
        scope: 'agent',
        expires: 'never',
      });
      expect(card.querySelector('.uk-approval__submitted')?.textContent).toBe(
        'Submitted · Always allowed by you, 14:02 · rule pnpm db:migrate *'
      );
    });

    it('confirms with mod+enter from the pattern field, but not plain Enter', () => {
      const card = mountPolicy();
      card.decide('always-allow');
      const input = card.querySelector('[name=pattern]') as HTMLInputElement;
      press(input, { key: 'Enter' });
      expect(card.hasAttribute('data-decided')).toBe(false);
      press(input, { key: 'Enter', code: 'Enter', ctrlKey: true });
      expect(card.dataset.decided).toBe('always-allow');
    });

    it('a held decision needs the hold', () => {
      const card = mountPolicy();
      (
        card.querySelector('[data-decision=bypass]') as HTMLButtonElement
      ).click();
      expect(card.decide('bypass')).toBe(false);
      const button = card.querySelector(
        '[data-decision=bypass]'
      ) as HTMLButtonElement;
      button.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, button: 0 })
      );
      vi.advanceTimersByTime(600);
      expect(card.dataset.decided).toBe('bypass');
    });
  });
});

describe('<uk-approval-card> in a live list', () => {
  const policyCard = (): ApprovalCard => {
    render(`
      <div id="a"><uk-approval-card>
        <pre class="uk-code">pnpm db:migrate --env staging</pre>
        <fieldset class="uk-policy" hidden><input name="pattern"><p class="uk-policy__matches"></p></fieldset>
        <div class="uk-approval__actions">
          <button data-decision="allow-once">Allow once</button>
          <button data-decision="always-allow">Always allow</button>
        </div>
      </uk-approval-card></div>`);
    return document.querySelector('uk-approval-card') as ApprovalCard;
  };

  it('keeps an open rule and stays unlocked when moved', async () => {
    const card = policyCard();
    vi.advanceTimersByTime(500);
    card.querySelector<HTMLElement>('[data-decision="always-allow"]')!.click();
    const input = card.querySelector<HTMLInputElement>('[name=pattern]')!;
    input.value = 'pnpm db:*';
    document.body.append(card);
    await Promise.resolve();
    expect(card.policyOpen).toBe(true);
    expect(card.locked).toBe(false);
    expect(input.value).toBe('pnpm db:*');
  });

  it('closes the rule and locks again when it comes back later', async () => {
    const card = policyCard();
    vi.advanceTimersByTime(500);
    card.querySelector<HTMLElement>('[data-decision="always-allow"]')!.click();
    card.remove();
    await Promise.resolve();
    expect(card.policyOpen).toBe(false);
    document.body.append(card);
    expect(card.locked).toBe(true);
  });

  it('lets the keyboard reach a long command', () => {
    const code = policyCard().querySelector<HTMLElement>('.uk-code')!;
    expect(code.tabIndex).toBe(0);
    expect(code.getAttribute('aria-label')).toBe('Command');
  });

  it('does not decide while an input method is composing', () => {
    const card = policyCard();
    vi.advanceTimersByTime(500);
    press(card, { key: 'Enter', code: 'Enter', isComposing: true });
    expect(card.hasAttribute('data-decided')).toBe(false);
  });
});

describe('<uk-approval-card> for other approval kinds', () => {
  const mergeCard = (): ApprovalCard => {
    render(`
      <uk-approval-card data-subject-kind="merge" data-subject="acme/api#142">
        <span class="uk-approval__kind" data-subject-kind-label></span>
        <fieldset class="uk-policy" hidden data-samples='["acme/api#7","acme/web#9"]'>
          <input name="pattern"><p class="uk-policy__matches"></p>
        </fieldset>
        <div class="uk-approval__actions">
          <button data-decision="allow-once">Allow once</button>
          <button data-decision="always-allow">Always allow</button>
        </div>
      </uk-approval-card>`);
    return document.querySelector('uk-approval-card') as ApprovalCard;
  };

  it('labels the kind and derives the rule from the subject', () => {
    const card = mergeCard();
    expect(card.querySelector('[data-subject-kind-label]')?.textContent).toBe(
      'PR merge'
    );
    vi.advanceTimersByTime(500);
    let detail: DecisionDetail | undefined;
    card.addEventListener(
      'uk-decision',
      e => (detail = (e as CustomEvent<DecisionDetail>).detail)
    );
    expect(card.decide('always-allow')).toBe(false);
    expect(card.querySelector<HTMLInputElement>('[name=pattern]')?.value).toBe(
      'acme/api#*'
    );
    expect(card.querySelector('.uk-policy__matches')?.textContent).toBe(
      'Also matches 1 of 2 recent requests: acme/api#7'
    );
    expect(card.decide('always-allow')).toBe(true);
    expect(detail?.kind).toBe('merge');
    expect(detail?.subject).toBe('acme/api#142');
    expect(detail?.policy?.kind).toBe('merge');
    expect(card.querySelector('.uk-approval__submitted')?.textContent).toBe(
      'Submitted · PR merge · Always allowed by you, 14:02 · rule acme/api#*'
    );
  });

  it('names the kind when allowed once', () => {
    const card = mergeCard();
    vi.advanceTimersByTime(500);
    card.decide('allow-once');
    expect(card.querySelector('.uk-approval__submitted')?.textContent).toBe(
      'Submitted · PR merge · Allowed once by you, 14:02'
    );
  });
});

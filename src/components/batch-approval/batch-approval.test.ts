import './batch-approval';
import '../hold-button/hold-button';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { handleEscape } from '../../core/keys';
import { render } from '../../test-utils';
import type { BatchApproval, BatchDetail } from './batch-approval';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 16, 14, 2));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(): BatchApproval {
  return render(`
    <uk-batch-approval pattern="pnpm test *">
      <p class="uk-batch__summary">Approve all <strong data-count>3</strong> like this</p>
      <ul class="uk-batch__items">
        <li class="uk-batch__item" data-id="a"><label><input type="checkbox" checked><code>pnpm test api</code></label></li>
        <li class="uk-batch__item" data-id="b"><label><input type="checkbox" checked><code>pnpm test web</code></label></li>
        <li class="uk-batch__item" data-id="c"><label><input type="checkbox" checked><code>pnpm test cli</code></label></li>
      </ul>
      <div class="uk-batch__actions">
        <button type="button" data-dismiss>Review one by one</button>
        <uk-hold-button><button type="button">Hold to allow <span data-count>3</span></button></uk-hold-button>
      </div>
    </uk-batch-approval>`) as BatchApproval;
}

const hold = (bar: Element): void => {
  const button = bar.querySelector(
    'uk-hold-button button'
  ) as HTMLButtonElement;
  button.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, button: 0 })
  );
  vi.advanceTimersByTime(600);
};

describe('<uk-batch-approval>', () => {
  it('keeps the count in step with checked items', () => {
    const bar = mount();
    const box = bar.querySelector('input') as HTMLInputElement;
    box.checked = false;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    expect(
      [...bar.querySelectorAll('[data-count]')].map(n => n.textContent)
    ).toEqual(['2', '2']);
    expect(bar.ids).toEqual(['b', 'c']);
  });

  it('disables the hold when nothing is checked', () => {
    const bar = mount();
    for (const box of bar.querySelectorAll('input')) box.checked = false;
    bar
      .querySelector('input')
      ?.dispatchEvent(new Event('change', { bubbles: true }));
    expect(
      (bar.querySelector('uk-hold-button button') as HTMLButtonElement).disabled
    ).toBe(true);
  });

  it('fires uk-batch after a full hold and collapses', () => {
    const bar = mount();
    let detail: BatchDetail | undefined;
    bar.addEventListener(
      'uk-batch',
      e => (detail = (e as CustomEvent<BatchDetail>).detail)
    );
    hold(bar);
    expect(detail?.ids).toEqual(['a', 'b', 'c']);
    expect(detail?.pattern).toBe('pnpm test *');
    expect(bar.hasAttribute('data-decided')).toBe(true);
    expect(bar.querySelector('.uk-batch__submitted')?.textContent).toBe(
      'Submitted · Allowed 3 matching pnpm test * by you, 14:02'
    );
  });

  it('dismisses from the button and from Esc while focused', () => {
    const bar = mount();
    let dismissed = 0;
    bar.addEventListener('uk-batch-dismiss', () => (dismissed += 1));
    (bar.querySelector('[data-dismiss]') as HTMLButtonElement).click();
    bar.dispatchEvent(new FocusEvent('focusin'));
    expect(handleEscape()).toBe(true);
    expect(dismissed).toBe(2);
  });
});

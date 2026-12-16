import './review-card';

import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import type { ReviewDetail, ReviewQueue } from './review-card';

afterEach(() => document.body.replaceChildren());

function mount(): ReviewQueue {
  return render(`
    <uk-review-queue>
      <header class="uk-review-queue__head"></header>
      <article class="uk-review" data-id="a" data-agent="x"><button data-action="open">Open</button></article>
      <article class="uk-review" data-id="b" data-agent="y"><button data-action="walk">Walk</button><button data-action="open">Open</button></article>
    </uk-review-queue>`) as ReviewQueue;
}

const press = (el: Element, init: KeyboardEventInit): void => {
  el.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  );
};

describe('<uk-review-queue>', () => {
  it('counts open work across agents', () => {
    expect(mount().textContent).toContain('2 to review · 2 agents');
  });

  it('moves with j/k and acts on the current card', () => {
    const queue = mount();
    const seen: string[] = [];
    queue.addEventListener('uk-review', e => {
      const d = (e as CustomEvent<ReviewDetail>).detail;
      seen.push(`${d.action}:${d.id}`);
    });
    press(queue, { key: 'w', code: 'KeyW' });
    expect(seen).toEqual([]);
    press(queue, { key: 'j', code: 'KeyJ' });
    press(queue, { key: 'w', code: 'KeyW' });
    press(queue, { key: 'Enter', code: 'Enter' });
    expect(seen).toEqual(['walk:b', 'open:b']);
    expect(queue.textContent).toContain('1 to review');
  });

  it('takes <uk-review> items and arrow keys', () => {
    const queue = render(`
      <uk-review-queue>
        <uk-review data-id="a"><button data-action="open">Open</button></uk-review>
        <uk-review data-id="b"><button data-action="open">Open</button></uk-review>
      </uk-review-queue>`) as ReviewQueue;
    const [a, b] = queue.cards();
    expect(queue.cards()).toHaveLength(2);
    expect([a?.tabIndex, b?.tabIndex]).toEqual([0, -1]);
    const seen: string[] = [];
    queue.addEventListener('uk-review', e =>
      seen.push((e as CustomEvent<ReviewDetail>).detail.id)
    );
    press(queue, { key: 'ArrowDown' });
    press(queue, { key: 'Enter' });
    expect(b?.getAttribute('aria-current')).toBe('true');
    expect(b?.getAttribute('role')).toBe('article');
    expect(seen).toEqual(['b']);
  });

  it('ignores keys while typing', () => {
    const queue = mount();
    const input = document.createElement('input');
    queue.querySelector('.uk-review')?.append(input);
    press(input, { key: 'j', code: 'KeyJ' });
    expect(queue.cards()[0]?.getAttribute('aria-current')).toBe('true');
  });
});

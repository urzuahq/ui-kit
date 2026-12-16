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
});

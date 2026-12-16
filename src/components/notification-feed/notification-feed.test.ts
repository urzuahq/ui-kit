import './notification-feed';

import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import type { NoteDetail, NotificationFeed } from './notification-feed';

afterEach(() => {
  document.body.replaceChildren();
});

function mount(): NotificationFeed {
  return render(`
    <uk-notification-feed global>
      <div class="uk-feed__head"><span><span data-unread-count></span> unread</span><button data-mark-all>Mark all read</button></div>
      <ol class="uk-feed">
        <li class="uk-note" data-id="1" data-unread><div class="uk-note__body"><p class="uk-note__title">billing-worker asked</p></div><kbd class="uk-note__hint"></kbd></li>
        <li class="uk-note" data-id="2" data-unread><div class="uk-note__body"><p class="uk-note__title">docs-site finished</p><p class="uk-note__reply">You: ok <span class="uk-delivery" data-delivery="queued"></span></p></div><kbd class="uk-note__hint"></kbd></li>
        <li class="uk-note" data-id="3"><div class="uk-note__body"><p class="uk-note__title">search-indexer failed</p></div><kbd class="uk-note__hint"></kbd></li>
      </ol>
    </uk-notification-feed>`) as NotificationFeed;
}

describe('<uk-notification-feed>', () => {
  it('counts unread and labels them', () => {
    const feed = mount();
    expect(feed.unread).toBe(2);
    expect(feed.querySelector('[data-unread-count]')?.textContent).toBe('2');
    expect(feed.querySelector('.uk-note')?.getAttribute('aria-label')).toBe(
      'Unread. billing-worker asked'
    );
    expect(feed.querySelector('.uk-delivery')?.textContent).toBe('Queued');
  });

  it('labels mod+1–9 hints', () => {
    const feed = mount();
    expect(
      [...feed.querySelectorAll('.uk-note__hint')].map(h => h.textContent)
    ).toEqual(['Ctrl+1', 'Ctrl+2', 'Ctrl+3']);
  });

  it('opens with mod+digit and marks read', () => {
    const feed = mount();
    let opened = '';
    let unread = -1;
    feed.addEventListener(
      'uk-open',
      e => (opened = (e as CustomEvent<NoteDetail>).detail.id)
    );
    feed.addEventListener(
      'uk-unread',
      e => (unread = (e as CustomEvent<{ count: number }>).detail.count)
    );
    document.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: '2',
        code: 'Digit2',
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      })
    );
    expect(opened).toBe('2');
    expect(unread).toBe(1);
  });

  it('opens on click and marks all read', () => {
    const feed = mount();
    (feed.querySelector('.uk-note') as HTMLElement).click();
    expect(feed.unread).toBe(1);
    (feed.querySelector('[data-mark-all]') as HTMLElement).click();
    expect(feed.unread).toBe(0);
    expect(feed.querySelector('[data-unread-count]')?.textContent).toBe('0');
  });

  it('moves a reply through delivery states', () => {
    const feed = mount();
    feed.setDelivery('2', 'delivered');
    expect(feed.querySelector('.uk-delivery')?.textContent).toBe('Delivered');
    feed.setDelivery('2', 'read');
    expect(
      feed.querySelector('.uk-delivery')?.getAttribute('data-delivery')
    ).toBe('read');
  });

  it('shows hints while the modifier is held', () => {
    const feed = mount();
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Control', ctrlKey: true })
    );
    expect(feed.hasAttribute('data-hints')).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Control' }));
    expect(feed.hasAttribute('data-hints')).toBe(false);
  });
});

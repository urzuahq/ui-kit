import './search';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { SearchDetail, UkSearch } from './search';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(attrs = ''): { search: UkSearch; queries: string[] } {
  const search = render(`
    <uk-search ${attrs}>
      <div class="uk-search">
        <span class="uk-icon" data-icon="search" aria-hidden="true"></span>
        <input class="uk-search__input" type="search" aria-label="Search sessions" />
      </div>
    </uk-search>`) as UkSearch;
  const queries: string[] = [];
  search.addEventListener('uk-search', e =>
    queries.push((e as CustomEvent<SearchDetail>).detail.query)
  );
  return { search, queries };
}

function type(search: UkSearch, value: string): void {
  const input = search.input as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

const slash = (
  target: EventTarget,
  init: KeyboardEventInit = {}
): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', {
    key: '/',
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
};

describe('<uk-search>', () => {
  it('debounces uk-search by 150ms', () => {
    const { search, queries } = mount();
    type(search, 'b');
    type(search, 'bi');
    type(search, 'bill');
    vi.advanceTimersByTime(149);
    expect(queries).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(queries).toEqual(['bill']);
  });

  it('fires at once on Enter', () => {
    const { search, queries } = mount();
    type(search, 'docs-site');
    search.input?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
    );
    expect(queries).toEqual(['docs-site']);
    vi.advanceTimersByTime(500);
    expect(queries).toEqual(['docs-site']);
  });

  it('shows the clear button only when there is text, and clears', () => {
    const { search, queries } = mount();
    const clear = search.querySelector(
      '.uk-search__clear'
    ) as HTMLButtonElement;
    expect(clear.hidden).toBe(true);
    expect(clear.getAttribute('aria-label')).toBe('Clear search');
    type(search, 'billing');
    expect(clear.hidden).toBe(false);
    vi.advanceTimersByTime(150);
    clear.click();
    expect(search.input?.value).toBe('');
    expect(clear.hidden).toBe(true);
    expect(queries).toEqual(['billing', '']);
    expect(document.activeElement).toBe(search.input);
  });

  it('clears on Escape only while there is text', () => {
    const { search } = mount();
    const input = search.input as HTMLInputElement;
    type(search, 'x');
    const esc = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(esc);
    expect(input.value).toBe('');
    expect(esc.defaultPrevented).toBe(true);
    const again = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(again);
    expect(again.defaultPrevented).toBe(false);
  });

  it('focuses on / when shortcut is set', () => {
    const { search } = mount('shortcut');
    const event = slash(document.body);
    expect(document.activeElement).toBe(search.input);
    expect(event.defaultPrevented).toBe(true);
    expect(search.querySelector('.uk-search__kbd')?.textContent).toBe('/');
  });

  it('ignores / while typing in another field', () => {
    const { search } = mount('shortcut');
    const other = render('<input id="other" />') as HTMLInputElement;
    other.focus();
    const event = slash(other);
    expect(document.activeElement).toBe(other);
    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).not.toBe(search.input);
  });

  it('ignores / with a modifier', () => {
    const { search } = mount('shortcut');
    slash(document.body, { ctrlKey: true });
    expect(document.activeElement).not.toBe(search.input);
  });

  it('does nothing without the shortcut attribute', () => {
    const { search } = mount();
    slash(document.body);
    expect(document.activeElement).not.toBe(search.input);
  });
});

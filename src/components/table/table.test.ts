import './table';

import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import type { SelectionDetail, UkTable } from './table';

afterEach(() => document.body.replaceChildren());

function mount(): UkTable {
  return render(`
    <uk-table>
      <table class="uk-table">
        <caption>Sessions</caption>
        <thead><tr>
          <th><input type="checkbox" data-select-all aria-label="Select all" /></th>
          <th data-sort="name" data-sort-type="string"><button type="button">Session</button></th>
          <th data-sort="cost" data-sort-type="number" class="uk-table__num"><button type="button">Cost</button></th>
          <th data-sort="started" data-sort-type="date"><button type="button">Started</button></th>
        </tr></thead>
        <tbody>
          <tr data-id="s1"><td><input type="checkbox" data-select aria-label="Select s1" /></td><td>review-bot</td><td class="uk-table__num">9.5</td><td data-value="2026-03-02">Mar 2</td></tr>
          <tr data-id="s2"><td><input type="checkbox" data-select aria-label="Select s2" /></td><td>billing-worker</td><td class="uk-table__num">10.25</td><td data-value="2026-01-15">Jan 15</td></tr>
          <tr data-id="s3"><td><input type="checkbox" data-select aria-label="Select s3" /></td><td>deploy-agent</td><td class="uk-table__num">2</td><td data-value="2026-02-20">Feb 20</td></tr>
        </tbody>
      </table>
    </uk-table>`) as UkTable;
}

const order = (t: UkTable): string[] =>
  [...t.querySelectorAll('tbody tr')].map(
    r => (r as HTMLElement).dataset.id ?? ''
  );

const header = (t: UkTable, name: string): HTMLElement =>
  t.querySelector(`th[data-sort="${name}"]`) as HTMLElement;

const press = (t: UkTable, name: string): void =>
  (header(t, name).querySelector('button') as HTMLElement).click();

describe('<uk-table> sorting', () => {
  it('starts with aria-sort none on sortable headers', () => {
    const t = mount();
    expect(header(t, 'name').getAttribute('aria-sort')).toBe('none');
  });

  it('sorts strings ascending, then descending, with aria-sort', () => {
    const t = mount();
    press(t, 'name');
    expect(order(t)).toEqual(['s2', 's3', 's1']);
    expect(header(t, 'name').getAttribute('aria-sort')).toBe('ascending');
    press(t, 'name');
    expect(order(t)).toEqual(['s1', 's3', 's2']);
    expect(header(t, 'name').getAttribute('aria-sort')).toBe('descending');
  });

  it('sorts numbers numerically, not as text', () => {
    const t = mount();
    press(t, 'cost');
    expect(order(t)).toEqual(['s3', 's1', 's2']);
  });

  it('sorts dates from data-value and resets the other headers', () => {
    const t = mount();
    press(t, 'name');
    press(t, 'started');
    expect(order(t)).toEqual(['s2', 's3', 's1']);
    expect(header(t, 'name').getAttribute('aria-sort')).toBe('none');
  });

  it('announces the sort in a polite live region', () => {
    const t = mount();
    press(t, 'cost');
    const live = t.querySelector('[role="status"]') as HTMLElement;
    expect(live.textContent).toBe('Sorted by Cost, ascending');
  });
});

describe('<uk-table> selection', () => {
  const box = (t: UkTable, id: string): HTMLInputElement =>
    t.querySelector(`tr[data-id="${id}"] [data-select]`) as HTMLInputElement;
  const all = (t: UkTable): HTMLInputElement =>
    t.querySelector('[data-select-all]') as HTMLInputElement;
  const toggle = (input: HTMLInputElement): void => {
    input.checked = !input.checked;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  it('marks rows and sets the header to indeterminate for a partial pick', () => {
    const t = mount();
    const seen: string[][] = [];
    t.addEventListener('uk-selection', e =>
      seen.push((e as CustomEvent<SelectionDetail>).detail.ids)
    );
    toggle(box(t, 's1'));
    expect(
      t.querySelector('tr[data-id="s1"]')?.hasAttribute('data-selected')
    ).toBe(true);
    expect(all(t).indeterminate).toBe(true);
    expect(all(t).checked).toBe(false);
    expect(seen).toEqual([['s1']]);
  });

  it('selects and clears everything from the header box', () => {
    const t = mount();
    toggle(all(t));
    expect(t.selectedIds).toEqual(['s1', 's2', 's3']);
    expect(all(t).checked).toBe(true);
    expect(all(t).indeterminate).toBe(false);
    toggle(all(t));
    expect(t.selectedIds).toEqual([]);
  });

  it('keeps selection with the row when sorted', () => {
    const t = mount();
    toggle(box(t, 's3'));
    press(t, 'name');
    expect(t.selectedIds).toEqual(['s3']);
  });
});

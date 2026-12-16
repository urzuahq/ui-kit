import { define, el, whenParsed } from '../../core/dom';

export interface SelectionDetail {
  ids: string[];
}

type SortType = 'string' | 'number' | 'date';

function cellValue(cell: Element | undefined): string {
  if (!cell) return '';
  return (cell as HTMLElement).dataset.value ?? (cell.textContent ?? '').trim();
}

function compare(a: string, b: string, type: SortType): number {
  if (type === 'number') {
    return (parseFloat(a) || 0) - (parseFloat(b) || 0);
  }
  if (type === 'date') return (Date.parse(a) || 0) - (Date.parse(b) || 0);
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * `<uk-table>` around a `table.uk-table`. A `th[data-sort]` holding a button
 * sorts its column (`data-sort-type` is string, number or date; cells may
 * carry `data-value`). `input[data-select]` in rows and `input[data-select-all]`
 * in the head drive selection; rows are identified by `data-id`. Fires
 * `uk-sort` `{column, direction}` and `uk-selection` `{ids}`.
 */
export class UkTable extends HTMLElement {
  private status = el('div', {
    class: 'uk-sr-only',
    role: 'status',
    'aria-live': 'polite',
  });

  connectedCallback(): void {
    whenParsed(() => {
      this.append(this.status);
      for (const th of this.querySelectorAll('th[data-sort]')) {
        if (!th.hasAttribute('aria-sort')) th.setAttribute('aria-sort', 'none');
      }
      this.syncSelection(false);
      this.addEventListener('click', this.onClick);
      this.addEventListener('change', this.onChange);
    });
  }

  disconnectedCallback(): void {
    this.removeEventListener('click', this.onClick);
    this.removeEventListener('change', this.onChange);
  }

  private get body(): HTMLTableSectionElement | null {
    return this.querySelector('tbody');
  }

  private get rows(): HTMLTableRowElement[] {
    return [...(this.body?.querySelectorAll('tr') ?? [])];
  }

  get selectedIds(): string[] {
    return this.rows
      .filter(r => r.hasAttribute('data-selected'))
      .map(r => r.dataset.id ?? '');
  }

  sortBy(
    th: HTMLTableCellElement,
    direction?: 'ascending' | 'descending'
  ): void {
    const next =
      direction ??
      (th.getAttribute('aria-sort') === 'ascending'
        ? 'descending'
        : 'ascending');
    for (const other of this.querySelectorAll('th[data-sort]')) {
      other.setAttribute('aria-sort', other === th ? next : 'none');
    }
    const type = (th.dataset.sortType ?? 'string') as SortType;
    const sign = next === 'ascending' ? 1 : -1;
    const index = [...(th.parentElement?.children ?? [])].indexOf(th);
    const sorted = this.rows
      .map((row, i) => ({ row, i, v: cellValue(row.children[index]) }))
      .sort((a, b) => sign * compare(a.v, b.v, type) || a.i - b.i);
    this.body?.append(...sorted.map(s => s.row));
    const name = (th.textContent ?? '').trim();
    this.status.textContent = `Sorted by ${name}, ${next}`;
    this.dispatchEvent(
      new CustomEvent('uk-sort', {
        detail: { column: th.dataset.sort ?? '', direction: next },
        bubbles: true,
      })
    );
  }

  private onClick = (event: Event): void => {
    const button = (event.target as HTMLElement).closest(
      'th[data-sort] button'
    );
    const th = button?.closest('th');
    if (th) this.sortBy(th);
  };

  private onChange = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    if (input.matches('[data-select-all]')) {
      for (const row of this.rows) this.setRow(row, input.checked);
    } else if (input.matches('[data-select]')) {
      const row = input.closest('tr');
      if (row) this.setRow(row, input.checked);
    } else {
      return;
    }
    this.syncSelection(true);
  };

  private setRow(row: HTMLTableRowElement, on: boolean): void {
    row.toggleAttribute('data-selected', on);
    const box = row.querySelector<HTMLInputElement>('[data-select]');
    if (box) box.checked = on;
  }

  private syncSelection(announce: boolean): void {
    const rows = this.rows;
    for (const row of rows) {
      const box = row.querySelector<HTMLInputElement>('[data-select]');
      if (box)
        this.setRow(row, box.checked || row.hasAttribute('data-selected'));
    }
    const all = this.querySelector<HTMLInputElement>('[data-select-all]');
    const count = rows.filter(r => r.hasAttribute('data-selected')).length;
    if (all) {
      all.checked = rows.length > 0 && count === rows.length;
      all.indeterminate = count > 0 && count < rows.length;
    }
    if (!announce) return;
    this.dispatchEvent(
      new CustomEvent<SelectionDetail>('uk-selection', {
        detail: { ids: this.selectedIds },
        bubbles: true,
      })
    );
  }
}

define('uk-table', UkTable);

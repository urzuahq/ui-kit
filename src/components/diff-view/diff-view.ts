import '../segmented-control/segmented-control';

import { define, el, isTyping } from '../../core/dom';
import { comboLabel, matches, pushEscape } from '../../core/keys';
import {
  type DiffFile,
  type DiffLine,
  fileKind,
  parseUnifiedDiff,
  splitRows,
} from './parse';

export interface DiffComment {
  file: string;
  line: number;
  side: 'old' | 'new';
  text: string;
}

export interface DiffSourceDetail {
  base: string;
  turn: string;
}

const BASE_LABELS: Record<string, string> = {
  session: 'Session',
  uncommitted: 'Uncommitted',
  branch: 'Branch',
};

let instance = 0;

/**
 * `<uk-diff-view layout="unified|split" bases="session,uncommitted,branch" turns="T1,T2,Current">`
 * with the patch in a `<pre class="uk-diff__source">` child (shown as-is without JS),
 * or set `patch` from script. J/K move the line cursor, `c` comments,
 * mod+Enter sends every pending comment in one `uk-comments` event.
 */
export class DiffView extends HTMLElement {
  static observedAttributes = ['layout'];

  private files: DiffFile[] = [];
  private comments: (DiffComment & { sent: boolean })[] = [];
  private body = el('div', { class: 'uk-diff__files' });
  private toolbar = el('div', { class: 'uk-diff__toolbar' });
  private sendButton = el('button', {
    class: 'uk-btn uk-btn--primary uk-diff__send',
    type: 'button',
    hidden: '',
  });
  private collapsed = new Set<string>();
  private expanded = new Set<string>();
  private closeEditor: (() => void) | null = null;
  private uid = (instance += 1);

  connectedCallback(): void {
    this.classList.add('uk-diff');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    const source = this.querySelector('.uk-diff__source');
    if (source && !this.files.length)
      this.files = parseUnifiedDiff(source.textContent ?? '');
    if (!this.contains(this.body)) {
      this.buildToolbar();
      this.append(this.toolbar, this.body);
    }
    this.dataset.enhanced = '';
    this.render();
    this.addEventListener('keydown', this.onKeyDown);
    this.addEventListener('click', this.onClick);
    this.addEventListener('change', this.onChange);
  }

  disconnectedCallback(): void {
    this.removeEventListener('keydown', this.onKeyDown);
    this.removeEventListener('click', this.onClick);
    this.removeEventListener('change', this.onChange);
    this.closeEditor?.();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.render();
  }

  set patch(text: string) {
    this.files = parseUnifiedDiff(text);
    this.comments = [];
    if (this.isConnected) this.render();
  }

  get layout(): 'unified' | 'split' {
    return this.getAttribute('layout') === 'split' ? 'split' : 'unified';
  }

  get pending(): DiffComment[] {
    return this.comments.filter(c => !c.sent).map(({ sent: _sent, ...c }) => c);
  }

  private segmented(
    label: string,
    name: string,
    values: string[],
    labels: Record<string, string> = {}
  ): HTMLElement {
    const seg = el('uk-segmented' as 'div', { 'aria-label': label });
    values.forEach((value, i) => {
      const input = el('input', {
        type: 'radio',
        name: `${name}-${this.uid}`,
        value,
        'data-control': name,
      });
      if (i === values.length - 1 && name !== 'layout') input.checked = true;
      if (name === 'layout' && value === this.layout) input.checked = true;
      seg.append(el('label', {}, input, labels[value] ?? value));
    });
    return seg;
  }

  private buildToolbar(): void {
    const bases = (this.getAttribute('bases') ?? '').split(',').filter(Boolean);
    const turns = (this.getAttribute('turns') ?? '').split(',').filter(Boolean);
    const parts: HTMLElement[] = [];
    if (bases.length)
      parts.push(this.segmented('Compare against', 'base', bases, BASE_LABELS));
    if (turns.length)
      parts.push(this.segmented('Changes from turn', 'turn', turns));
    parts.push(
      this.segmented('Layout', 'layout', ['unified', 'split'], {
        unified: 'Unified',
        split: 'Split',
      })
    );
    this.toolbar.replaceChildren(...parts, this.sendButton);
  }

  private onChange = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    const control = input.dataset.control;
    if (control === 'layout') {
      this.setAttribute('layout', input.value);
      return;
    }
    if (control === 'base' || control === 'turn') {
      const value = (name: string): string =>
        this.toolbar.querySelector<HTMLInputElement>(
          `input[data-control="${name}"]:checked`
        )?.value ?? '';
      this.dispatchEvent(
        new CustomEvent<DiffSourceDetail>('uk-diff-source', {
          bubbles: true,
          detail: { base: value('base'), turn: value('turn') },
        })
      );
    }
  };

  private isCollapsed(path: string): boolean {
    if (this.expanded.has(path)) return false;
    return this.collapsed.has(path) || fileKind(path) !== 'source';
  }

  private render(): void {
    this.dataset.layout = this.layout;
    const cursor = this.cursorRow();
    const cursorKey = cursor
      ? `${cursor.dataset.file}:${cursor.dataset.side}:${cursor.dataset.line}`
      : null;
    this.body.replaceChildren(...this.files.map(f => this.renderFile(f)));
    const rows = this.lineRows();
    const keep = cursorKey
      ? rows.find(
          r =>
            `${r.dataset.file}:${r.dataset.side}:${r.dataset.line}` ===
            cursorKey
        )
      : undefined;
    this.setCursor(keep ?? rows[0] ?? null, false);
    this.updateSend();
  }

  private renderFile(file: DiffFile): HTMLElement {
    const kind = fileKind(file.path);
    const section = el('section', {
      class: 'uk-diff__file',
      'data-path': file.path,
      'data-kind': kind,
    });
    const collapsed = this.isCollapsed(file.path);
    if (collapsed) section.dataset.collapsed = '';
    const head = el(
      'button',
      {
        class: 'uk-diff__filehead',
        type: 'button',
        'aria-expanded': String(!collapsed),
        'data-action': 'toggle-file',
      },
      el(
        'span',
        { class: 'uk-diff__path' },
        file.oldPath && file.oldPath !== file.path
          ? `${file.oldPath} → ${file.path}`
          : file.path
      )
    );
    if (kind !== 'source')
      head.append(
        el(
          'span',
          { class: 'uk-chip' },
          kind === 'generated' ? 'Generated' : 'Test'
        )
      );
    head.append(
      el(
        'span',
        {
          class: 'uk-diff__stat',
          'aria-label': `${file.added} added, ${file.removed} removed`,
        },
        el('span', { class: 'uk-diff__stat-add' }, `+${file.added}`),
        el('span', { class: 'uk-diff__stat-del' }, `−${file.removed}`)
      )
    );
    section.append(head);
    if (file.binary) {
      section.append(
        el('p', { class: 'uk-diff__code' }, 'Binary file changed')
      );
      return section;
    }
    const table = el('table', { class: 'uk-diff__table' });
    const cols = this.layout === 'split' ? 4 : 3;
    const widths =
      this.layout === 'split'
        ? ['num', 'code', 'num', 'code']
        : ['num', 'num', 'code'];
    table.append(
      el(
        'colgroup',
        {},
        ...widths.map(w => el('col', { class: `uk-diff__col-${w}` }))
      )
    );
    for (const hunk of file.hunks) {
      table.append(
        el(
          'tr',
          { class: 'uk-diff__hunk' },
          el('td', { colspan: String(cols) }, hunk.header)
        )
      );
      if (this.layout === 'split') {
        for (const [left, right] of splitRows(hunk)) {
          const row = this.lineRow(file.path, right ?? left);
          row.replaceChildren(
            this.num(left?.oldNo ?? null),
            this.code(left, left?.kind === 'add' ? null : left),
            this.num(right?.newNo ?? null, true),
            this.code(right, right?.kind === 'del' ? null : right)
          );
          table.append(row, ...this.notesFor(file.path, right ?? left, cols));
        }
      } else {
        for (const line of hunk.lines) {
          const row = this.lineRow(file.path, line);
          row.dataset.kind = line.kind;
          row.append(
            this.num(line.oldNo),
            this.num(line.newNo),
            this.code(line, line)
          );
          table.append(row, ...this.notesFor(file.path, line, cols));
        }
      }
    }
    section.append(table);
    return section;
  }

  private lineRow(path: string, line: DiffLine | null): HTMLElement {
    const side = line?.kind === 'del' ? 'old' : 'new';
    const no = side === 'old' ? line?.oldNo : line?.newNo;
    return el('tr', {
      class: 'uk-diff__line',
      tabindex: '-1',
      'data-file': path,
      'data-side': side,
      'data-line': String(no ?? ''),
    });
  }

  private num(n: number | null, sep = false): HTMLElement {
    return el(
      'td',
      { class: `uk-diff__num${sep ? ' uk-diff__split-sep' : ''}` },
      n == null ? '' : String(n)
    );
  }

  private code(line: DiffLine | null, shown: DiffLine | null): HTMLElement {
    if (!line || !shown)
      return el('td', { class: 'uk-diff__code', 'data-kind': 'empty' });
    const sign = shown.kind === 'add' ? '+' : shown.kind === 'del' ? '−' : ' ';
    return el(
      'td',
      { class: 'uk-diff__code', 'data-kind': shown.kind },
      el('span', { class: 'uk-diff__sign', 'aria-hidden': 'true' }, sign),
      el(
        'span',
        { class: 'uk-sr-only' },
        shown.kind === 'add'
          ? 'added: '
          : shown.kind === 'del'
            ? 'removed: '
            : ''
      ),
      shown.text
    );
  }

  private notesFor(
    path: string,
    line: DiffLine | null,
    cols: number
  ): HTMLElement[] {
    if (!line) return [];
    const side = line.kind === 'del' ? 'old' : 'new';
    const no = side === 'old' ? line.oldNo : line.newNo;
    return this.comments
      .filter(c => c.file === path && c.side === side && c.line === no)
      .map(c =>
        el(
          'tr',
          { class: 'uk-diff__note' },
          el(
            'td',
            { colspan: String(cols) },
            el(
              'div',
              { class: 'uk-diff__notebody' },
              el('p', {}, c.text),
              el(
                'span',
                { class: 'uk-chip', 'data-tone': c.sent ? 'done' : 'needs' },
                c.sent ? 'Sent' : 'Pending'
              )
            )
          )
        )
      );
  }

  private lineRows(): HTMLElement[] {
    return [
      ...this.body.querySelectorAll<HTMLElement>(
        '.uk-diff__file:not([data-collapsed]) .uk-diff__line'
      ),
    ];
  }

  private cursorRow(): HTMLElement | null {
    return this.body.querySelector<HTMLElement>('.uk-diff__line[data-cursor]');
  }

  private setCursor(row: HTMLElement | null, focus = true): void {
    for (const r of this.body.querySelectorAll('.uk-diff__line[data-cursor]'))
      r.removeAttribute('data-cursor');
    if (!row) return;
    row.dataset.cursor = '';
    if (focus) row.focus({ preventScroll: true });
    if (focus) row.scrollIntoView?.({ block: 'nearest' });
  }

  private moveCursor(delta: number): void {
    const rows = this.lineRows();
    const i = rows.indexOf(this.cursorRow() as HTMLElement);
    this.setCursor(
      rows[Math.min(rows.length - 1, Math.max(0, i + delta))] ?? null
    );
  }

  /** Opens a comment box under the cursor line. */
  openComment(): void {
    const row = this.cursorRow();
    if (!row?.dataset.line) return;
    this.closeEditor?.();
    const cols = this.layout === 'split' ? 4 : 3;
    const textarea = el('textarea', {
      class: 'uk-reply',
      rows: '2',
      placeholder: 'Comment for the agent · Enter to add, Esc to cancel',
      'aria-label': `Comment on line ${row.dataset.line}`,
    });
    const editor = el(
      'tr',
      { class: 'uk-diff__note uk-diff__editor' },
      el(
        'td',
        { colspan: String(cols) },
        el('div', { class: 'uk-diff__notebody' }, textarea)
      )
    );
    row.after(editor);
    textarea.focus();
    const close = (): void => {
      editor.remove();
      popEscape();
      this.closeEditor = null;
      row.focus({ preventScroll: true });
    };
    const popEscape = pushEscape(close);
    this.closeEditor = close;
    textarea.addEventListener('keydown', event => {
      if (
        event.key === 'Enter' &&
        !event.shiftKey &&
        !event.metaKey &&
        !event.ctrlKey
      ) {
        event.preventDefault();
        event.stopPropagation();
        const text = textarea.value.trim();
        if (text) {
          this.comments.push({
            file: row.dataset.file ?? '',
            line: Number(row.dataset.line),
            side: row.dataset.side === 'old' ? 'old' : 'new',
            text,
            sent: false,
          });
        }
        close();
        this.render();
        this.focusCursor();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    });
  }

  private focusCursor(): void {
    this.cursorRow()?.focus({ preventScroll: true });
  }

  /** Sends every pending comment as one batch. */
  send(): boolean {
    const batch = this.pending;
    if (!batch.length) return false;
    this.dispatchEvent(
      new CustomEvent<{ comments: DiffComment[] }>('uk-comments', {
        bubbles: true,
        detail: { comments: batch },
      })
    );
    for (const c of this.comments) c.sent = true;
    this.render();
    return true;
  }

  private updateSend(): void {
    const n = this.pending.length;
    this.sendButton.hidden = n === 0;
    this.sendButton.replaceChildren(
      `Send ${n} comment${n === 1 ? '' : 's'} to agent `,
      el('kbd', { class: 'uk-kbd' }, comboLabel('mod+enter'))
    );
  }

  private onClick = (event: Event): void => {
    const target = event.target as Element;
    if (target.closest('.uk-diff__send')) {
      this.send();
      return;
    }
    const head = target.closest<HTMLElement>('[data-action="toggle-file"]');
    if (head) {
      const path =
        head.closest<HTMLElement>('.uk-diff__file')?.dataset.path ?? '';
      if (this.isCollapsed(path)) {
        this.expanded.add(path);
        this.collapsed.delete(path);
      } else {
        this.collapsed.add(path);
        this.expanded.delete(path);
      }
      this.render();
      return;
    }
    const row = target.closest<HTMLElement>('.uk-diff__line');
    if (row) this.setCursor(row);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    if (matches(event, 'mod+enter')) {
      if (this.send()) event.preventDefault();
      return;
    }
    if (isTyping(event)) return;
    if (matches(event, 'j') || matches(event, 'arrowdown')) {
      this.moveCursor(1);
      event.preventDefault();
    } else if (matches(event, 'k') || matches(event, 'arrowup')) {
      this.moveCursor(-1);
      event.preventDefault();
    } else if (matches(event, 'c')) {
      this.openComment();
      event.preventDefault();
    }
  };
}

define('uk-diff-view', DiffView);

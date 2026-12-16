import { define, el } from '../../core/dom';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogLine {
  text: string;
  level?: LogLevel;
  time?: string;
}

export type LogInput = string | LogLine;

const SEVERITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const TAG: Record<LogLevel, string> = {
  debug: 'DEBUG',
  info: 'INFO',
  warn: 'WARN',
  error: 'ERROR',
};

const DEFAULT_MAX = 2000;
const BOTTOM_SLACK = 8;

interface Entry {
  n: number;
  line: LogLine;
  node: HTMLElement;
  shown: boolean;
}

function isLevel(value: string | undefined): value is LogLevel {
  return value !== undefined && value in SEVERITY;
}

function lineNode(entry: Omit<Entry, 'node' | 'shown'>): HTMLElement {
  const { n, line } = entry;
  const node = el('div', { class: 'uk-log__line', 'data-n': String(n) });
  if (line.level) node.dataset.level = line.level;
  node.append(
    el('span', { class: 'uk-log__no', 'aria-hidden': 'true' }, String(n)),
    el('time', { class: 'uk-log__time' }, line.time ?? ''),
    el('span', { class: 'uk-log__level' }, line.level ? TAG[line.level] : ''),
    el('span', { class: 'uk-log__text' }, line.text)
  );
  return node;
}

/**
 * `<uk-log max-lines="2000">` over `.uk-log__lines`. Lines are mono, with an
 * optional time and a level tag in words. `write()` queues and paints once
 * per frame, so thousands of lines cost one layout. Following pauses when the
 * reader scrolls up. Lines are never announced; the status text is.
 */
export class Log extends HTMLElement {
  static observedAttributes = ['max-lines'];

  private entries: Entry[] = [];
  private queue: LogLine[] = [];
  private frame = 0;
  private nextN = 1;
  private following = true;
  private filter = '';
  private minLevel = -1;
  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  private followBtn = el(
    'button',
    {
      class: 'uk-btn uk-btn--quiet uk-log__follow',
      type: 'button',
      'aria-pressed': 'true',
    },
    'Follow'
  );
  private wrapBtn = el(
    'button',
    {
      class: 'uk-btn uk-btn--quiet uk-log__wrap',
      type: 'button',
      'aria-pressed': 'false',
    },
    'Wrap'
  );
  private copyBtn = el(
    'button',
    { class: 'uk-btn uk-btn--quiet uk-log__copy', type: 'button' },
    'Copy all'
  );
  private filterInput = el('input', {
    class: 'uk-log__filter',
    type: 'search',
    placeholder: 'Filter lines',
    'aria-label': 'Filter lines',
    autocomplete: 'off',
  });
  private levelSelect = el(
    'select',
    { class: 'uk-log__levels', 'aria-label': 'Level' },
    el('option', { value: 'all' }, 'All levels'),
    el('option', { value: 'info' }, 'Info and above'),
    el('option', { value: 'warn' }, 'Warnings and above'),
    el('option', { value: 'error' }, 'Errors only')
  );
  private status = el(
    'span',
    { class: 'uk-log__status', role: 'status' },
    'Following'
  );
  private count = el('span', { class: 'uk-log__count' });

  connectedCallback(): void {
    this.classList.add('uk-log');
    const scroller = this.scroller;
    scroller.setAttribute('role', 'log');
    scroller.setAttribute('aria-live', 'off');
    if (!scroller.hasAttribute('tabindex')) scroller.tabIndex = 0;
    if (!scroller.hasAttribute('aria-label')) {
      scroller.setAttribute('aria-label', 'Log');
    }
    this.adopt();
    this.querySelector('.uk-log__toolbar')?.remove();
    this.buildToolbar();
    this.followBtn.addEventListener('click', this.onFollow);
    this.wrapBtn.addEventListener('click', this.onWrap);
    this.copyBtn.addEventListener('click', this.onCopy);
    this.filterInput.addEventListener('input', this.onFilter);
    this.levelSelect.addEventListener('change', this.onLevel);
    scroller.addEventListener('scroll', this.onScroll);
    this.renderStatus();
    this.toTail();
  }

  disconnectedCallback(): void {
    this.followBtn.removeEventListener('click', this.onFollow);
    this.wrapBtn.removeEventListener('click', this.onWrap);
    this.copyBtn.removeEventListener('click', this.onCopy);
    this.filterInput.removeEventListener('input', this.onFilter);
    this.levelSelect.removeEventListener('change', this.onLevel);
    this.scroller.removeEventListener('scroll', this.onScroll);
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (this.copyTimer) clearTimeout(this.copyTimer);
    this.copyTimer = null;
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.trim();
  }

  get scroller(): HTMLElement {
    let lines = this.querySelector<HTMLElement>('.uk-log__lines');
    if (!lines) {
      lines = el('div', { class: 'uk-log__lines' });
      this.append(lines);
    }
    return lines;
  }

  get maxLines(): number {
    const v = Number(this.getAttribute('max-lines'));
    return v > 0 ? Math.floor(v) : DEFAULT_MAX;
  }

  get size(): number {
    return this.entries.length;
  }

  get follow(): boolean {
    return this.following;
  }

  set follow(value: boolean) {
    this.following = value;
    this.renderStatus();
    if (value) this.toTail();
  }

  /** Queues lines; they paint together on the next frame. */
  write(...inputs: (LogInput | LogInput[])[]): void {
    for (const input of inputs.flat()) {
      if (typeof input === 'string') {
        for (const text of input.split('\n')) this.queue.push({ text });
      } else {
        this.queue.push(input);
      }
    }
    if (this.queue.length > 0 && !this.frame) {
      this.frame = requestAnimationFrame(() => this.flush());
    }
  }

  /** Paints anything queued now. */
  flush(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (this.queue.length === 0) return;
    const batch = this.queue;
    this.queue = [];
    const fragment = document.createDocumentFragment();
    for (const line of batch) {
      const entry = this.makeEntry(line);
      this.entries.push(entry);
      this.paint(entry);
      fragment.append(entry.node);
    }
    this.scroller.append(fragment);
    this.trim();
    this.renderCount();
    if (this.following) this.toTail();
  }

  clear(): void {
    this.queue = [];
    this.entries = [];
    this.scroller.replaceChildren();
    this.renderCount();
  }

  /** Plain text of the lines currently shown. */
  text(): string {
    return this.entries
      .filter(e => e.shown)
      .map(e =>
        [e.line.time, e.line.level && TAG[e.line.level], e.line.text]
          .filter(Boolean)
          .join(' ')
      )
      .join('\n');
  }

  private adopt(): void {
    for (const node of this.scroller.querySelectorAll<HTMLElement>(
      '.uk-log__line'
    )) {
      const level = node.dataset.level;
      const line: LogLine = {
        text: node.querySelector('.uk-log__text')?.textContent ?? '',
        level: isLevel(level) ? level : undefined,
        time: node.querySelector('.uk-log__time')?.textContent || undefined,
      };
      const entry = { n: this.nextN, line, node, shown: true };
      this.nextN += 1;
      node.dataset.n = String(entry.n);
      node.querySelector('.uk-log__no')?.replaceChildren(String(entry.n));
      this.entries.push(entry);
    }
    this.trim();
  }

  private buildToolbar(): void {
    const bar = el(
      'div',
      { class: 'uk-log__toolbar' },
      this.filterInput,
      this.levelSelect,
      this.count,
      this.status,
      this.followBtn,
      this.wrapBtn,
      this.copyBtn
    );
    this.insertBefore(bar, this.firstChild);
  }

  private makeEntry(line: LogLine): Entry {
    const n = this.nextN;
    this.nextN += 1;
    return { n, line, node: lineNode({ n, line }), shown: true };
  }

  private severity(line: LogLine): number {
    return SEVERITY[line.level ?? 'info'];
  }

  private passes(line: LogLine): boolean {
    if (this.minLevel >= 0 && this.severity(line) < this.minLevel) return false;
    if (!this.filter) return true;
    return line.text.toLowerCase().includes(this.filter);
  }

  /** Applies the filters and the match highlight to one line. */
  private paint(entry: Entry): void {
    const shown = this.passes(entry.line);
    entry.shown = shown;
    entry.node.hidden = !shown;
    if (!shown) return;
    const target = entry.node.querySelector('.uk-log__text');
    if (!target) return;
    const { text } = entry.line;
    if (!this.filter) {
      if (target.childElementCount > 0 || target.textContent !== text) {
        target.textContent = text;
      }
      return;
    }
    const lower = text.toLowerCase();
    const parts: (Node | string)[] = [];
    let from = 0;
    for (;;) {
      const at = lower.indexOf(this.filter, from);
      if (at < 0) break;
      parts.push(text.slice(from, at));
      parts.push(el('mark', {}, text.slice(at, at + this.filter.length)));
      from = at + this.filter.length;
    }
    parts.push(text.slice(from));
    target.replaceChildren(...parts);
  }

  private repaint(): void {
    for (const entry of this.entries) this.paint(entry);
    this.renderCount();
  }

  private trim(): void {
    const extra = this.entries.length - this.maxLines;
    if (extra <= 0) return;
    for (const entry of this.entries.splice(0, extra)) entry.node.remove();
    this.renderCount();
  }

  private renderCount(): void {
    const shown = this.entries.filter(e => e.shown).length;
    const total = this.entries.length;
    this.count.textContent =
      shown === total ? `${total} lines` : `${shown} of ${total} lines`;
  }

  private renderStatus(): void {
    this.dataset.following = String(this.following);
    this.status.textContent = this.following ? 'Following' : 'Paused';
    this.followBtn.setAttribute('aria-pressed', String(this.following));
  }

  private toTail(): void {
    const s = this.scroller;
    s.scrollTop = s.scrollHeight;
  }

  private onScroll = (): void => {
    const s = this.scroller;
    const atTail =
      s.scrollHeight - s.scrollTop - s.clientHeight <= BOTTOM_SLACK;
    if (atTail !== this.following) {
      this.following = atTail;
      this.renderStatus();
    }
  };

  private onFollow = (): void => {
    this.follow = !this.following;
  };

  private onWrap = (): void => {
    const on = !this.hasAttribute('data-wrap');
    this.toggleAttribute('data-wrap', on);
    this.wrapBtn.setAttribute('aria-pressed', String(on));
  };

  private onFilter = (): void => {
    this.filter = this.filterInput.value.trim().toLowerCase();
    this.repaint();
  };

  private onLevel = (): void => {
    const v = this.levelSelect.value;
    this.minLevel = isLevel(v) ? SEVERITY[v] : -1;
    this.repaint();
  };

  private onCopy = (): void => {
    void navigator.clipboard?.writeText(this.text());
    this.copyBtn.textContent = 'Copied';
    if (this.copyTimer) clearTimeout(this.copyTimer);
    this.copyTimer = setTimeout(() => {
      this.copyBtn.textContent = 'Copy all';
    }, 1500);
  };
}

define('uk-log', Log);

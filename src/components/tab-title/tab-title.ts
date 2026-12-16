import { define } from '../../core/dom';

export interface TabTitleOptions {
  /** Fixed base title. Default: whatever the page title is, tracked as it changes. */
  base?: string;
  /** Builds the title from the count and base. Default: "(3) Base". */
  format?: (count: number, base: string) => string;
}

export interface TabTitle {
  set(count: number): void;
  restore(): void;
}

// Another writer (such as an attention ring) may already have prefixed a count.
const bare = (title: string): string => title.replace(/^\(\d+\+?\)\s+/, '');

const defaultFormat = (count: number, base: string): string =>
  `(${count}) ${base}`;

/**
 * Prefixes `document.title` with a count: "(3) Inbox". Zero leaves the base.
 * Repeated `set` calls replace the prefix. If something else rewrites the
 * title meanwhile, that text becomes the new base. `restore()` puts back the
 * current base.
 */
export function createTabTitle(options: TabTitleOptions = {}): TabTitle {
  const format = options.format ?? defaultFormat;
  let base = options.base ?? bare(document.title);
  let applied: string | null = null;

  const sync = (): void => {
    if (
      options.base == null &&
      applied !== null &&
      document.title !== applied
    ) {
      base = bare(document.title);
      applied = null;
    }
  };

  return {
    set(count) {
      sync();
      const n = Number.isFinite(count) ? Math.floor(count) : 0;
      if (n > 0) {
        applied = format(n, base);
        document.title = applied;
      } else {
        applied = null;
        document.title = base;
      }
    },
    restore() {
      sync();
      applied = null;
      document.title = base;
    },
  };
}

/**
 * `<uk-tab-title count="3" base="Inbox">` drives the page title declaratively
 * and restores it when removed. It renders nothing.
 */
export class TabTitleElement extends HTMLElement {
  static observedAttributes = ['count', 'base'];
  private controller: TabTitle | null = null;

  connectedCallback(): void {
    this.hidden = true;
    this.make();
  }

  disconnectedCallback(): void {
    this.controller?.restore();
    this.controller = null;
  }

  attributeChangedCallback(name: string): void {
    if (!this.isConnected) return;
    if (name === 'base') {
      this.controller?.restore();
      this.make();
    } else this.controller?.set(Number(this.getAttribute('count')));
  }

  private make(): void {
    const base = this.getAttribute('base');
    this.controller = createTabTitle(base == null ? {} : { base });
    this.controller.set(Number(this.getAttribute('count')));
  }
}

define('uk-tab-title', TabTitleElement);

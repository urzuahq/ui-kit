import { define, el } from '../../core/dom';
import { formatAge, onTick, parseSince } from '../../core/time';

export interface UsageWindow {
  /** Short window name, such as "5h" or "7d". */
  name: string;
  /** Share used, 0–1. */
  used: number;
  /** When the window resets: epoch ms, ISO date, or seconds from now as "+13380". */
  resets?: string | number;
}

export type UsageLevel = 'ok' | 'warn' | 'high';

export function usageLevel(used: number): UsageLevel {
  if (used >= 0.9) return 'high';
  if (used >= 0.7) return 'warn';
  return 'ok';
}

const LEVEL_TEXT: Record<UsageLevel, string> = {
  ok: '',
  warn: 'getting close',
  high: 'near limit',
};

function resetsAt(value: UsageWindow['resets'], now: number): number | null {
  if (value == null) return null;
  if (typeof value === 'number') return value;
  const v = value.trim();
  if (/^\+\d+(\.\d+)?$/.test(v)) return now + Number(v.slice(1)) * 1000;
  return parseSince(v, now);
}

export function windowNode(win: UsageWindow, now: number): HTMLElement {
  const pct = Math.round(Math.max(0, Math.min(1, win.used)) * 100);
  const level = usageLevel(win.used);
  const node = el(
    'span',
    { class: 'uk-usage__window', 'data-level': level },
    el('span', { class: 'uk-usage__name' }, win.name),
    el('span', {
      class: 'uk-usage__bar',
      'aria-hidden': 'true',
      style: `--uk-usage: ${pct}%`,
    }),
    el('span', { class: 'uk-usage__pct' }, `${pct}%`)
  );
  if (level !== 'ok') {
    node.append(el('span', { class: 'uk-usage__level' }, LEVEL_TEXT[level]));
  }
  const at = resetsAt(win.resets, now);
  if (at != null) {
    const reset = el(
      'span',
      { class: 'uk-usage__reset', 'data-at': String(at) },
      formatAge(at - now)
    );
    reset.title = `Resets at ${new Date(at).toLocaleString()}`;
    node.append(reset);
  }
  return node;
}

/**
 * `<uk-usage-meter windows='[{"name":"5h","used":0.06,"resets":"+13380"}]'>`.
 * Renders the `.uk-usage` markup and counts reset times down. Server HTML
 * with the same classes works without it.
 */
export class UsageMeter extends HTMLElement {
  static observedAttributes = ['windows'];
  private stop: (() => void) | null = null;

  connectedCallback(): void {
    this.classList.add('uk-usage');
    if (!this.getAttribute('role')) this.setAttribute('role', 'group');
    if (!this.hasAttribute('aria-label'))
      this.setAttribute('aria-label', 'Usage');
    if (this.hasAttribute('windows')) this.renderWindows();
    this.stop = onTick(this.tick);
  }

  disconnectedCallback(): void {
    this.stop?.();
    this.stop = null;
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.renderWindows();
  }

  get windows(): UsageWindow[] {
    try {
      const parsed: unknown = JSON.parse(this.getAttribute('windows') ?? '[]');
      return Array.isArray(parsed) ? (parsed as UsageWindow[]) : [];
    } catch {
      return [];
    }
  }

  set windows(value: UsageWindow[]) {
    this.setAttribute('windows', JSON.stringify(value));
  }

  private renderWindows(): void {
    const now = Date.now();
    const wins = this.windows;
    const row = el(
      'span',
      { class: 'uk-usage__row' },
      ...wins.map(w => windowNode(w, now))
    );
    if (wins.length > 1) {
      const hidden = wins
        .slice(1)
        .map(w => `${w.name} ${Math.round(w.used * 100)}%`)
        .join(', ');
      row.append(
        el(
          'span',
          { class: 'uk-chip uk-usage__more', title: hidden },
          `+${wins.length - 1}`
        )
      );
    }
    this.replaceChildren(row);
  }

  private tick = (now: number): void => {
    for (const reset of this.querySelectorAll<HTMLElement>(
      '.uk-usage__reset[data-at]'
    )) {
      reset.textContent = formatAge(Number(reset.dataset.at) - now);
    }
  };
}

define('uk-usage-meter', UsageMeter);

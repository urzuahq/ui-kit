import '../status-glyph/status-glyph';

import { define, el } from '../../core/dom';
import { formatAge, onTick, parseSince } from '../../core/time';
import { stateInfo, type Tone } from '../../states';

export type RiskLevel = 'high' | 'medium' | 'low';

/** Risk words and tones. The bar count (3, 2, 1) is the shape cue. */
export const RISK: Record<RiskLevel, { label: string; tone: Tone }> = {
  high: { label: 'High risk', tone: 'error' },
  medium: { label: 'Medium risk', tone: 'needs' },
  low: { label: 'Low risk', tone: 'done' },
};

const HIGH_WORDS = [
  'high',
  'risky',
  'danger',
  'dangerous',
  'critical',
  'unsafe',
  'true',
  'yes',
];
const MEDIUM_WORDS = [
  'medium',
  'med',
  'moderate',
  'mid',
  'caution',
  'warn',
  'warning',
];
const LOW_WORDS = ['low', 'safe', 'ok', 'none', 'false', 'no'];

/**
 * Maps a source value onto a RiskLevel, or null when it can't be read.
 * - booleans: true is high, false is low (a two-level source never yields medium)
 * - words, case-insensitive: high/risky/critical/unsafe, medium/moderate/caution, low/safe/ok
 * - scores 0 to 1 (clamped; numeric strings work too): >= 0.67 high, >= 0.34 medium, else low.
 *   With `{ levels: 2 }` the cut is at 0.5 and medium is never returned.
 * For a two-level source use `state="risk-high"` and `state="risk-low"` directly,
 * or `risk="risky"` on the element.
 */
export function riskLevel(
  value: unknown,
  opts: { levels?: 2 | 3 } = {}
): RiskLevel | null {
  if (typeof value === 'boolean') return value ? 'high' : 'low';
  let score: number | null = null;
  if (typeof value === 'number') score = value;
  else if (typeof value === 'string') {
    const word = value.trim().toLowerCase();
    if (HIGH_WORDS.includes(word)) return 'high';
    if (MEDIUM_WORDS.includes(word)) return opts.levels === 2 ? null : 'medium';
    if (LOW_WORDS.includes(word)) return 'low';
    if (word !== '') score = Number(word);
  }
  if (score == null || Number.isNaN(score)) return null;
  const n = Math.min(1, Math.max(0, score));
  if (opts.levels === 2) return n >= 0.5 ? 'high' : 'low';
  if (n >= 0.67) return 'high';
  return n >= 0.34 ? 'medium' : 'low';
}

function riskBars(level: RiskLevel): HTMLElement {
  return el(
    'span',
    { class: 'uk-risk', 'data-level': level, 'aria-hidden': 'true' },
    el('i'),
    el('i'),
    el('i')
  );
}

/**
 * `<uk-state-label state="needs-answer" since="-720" overdue-after="600">`
 * Renders "◔ Needs answer · 12m". `label` overrides the word, e.g. "Sleeping until 14:00".
 * `state="tag" label="queued"` is the neutral form for freeform words: no glyph, no tone.
 * `state="risk-high"` (also `risk-medium`, `risk-low`) shows bars and "High risk".
 * Two-level sources use only `risk-high` and `risk-low`. `risk="risky|safe|high|low|medium|0.8"`
 * maps through `riskLevel()` and applies when `state` is not set.
 */
export class StateLabel extends HTMLElement {
  static observedAttributes = [
    'state',
    'label',
    'since',
    'overdue-after',
    'risk',
  ];

  private glyph = el('uk-status-glyph' as 'span', { decorative: '' });
  private word = el('span', { class: 'uk-state__label' });
  private timer = el('span', { class: 'uk-state__timer' });
  private stop: (() => void) | null = null;
  /** Resolved once, so a relative `since` ("-720") keeps ageing. */
  private since: number | null = null;

  connectedCallback(): void {
    if (!this.contains(this.word)) {
      this.replaceChildren(this.glyph, this.word, this.timer);
    }
    this.render();
    this.stop = onTick(now => this.renderTimer(now));
  }

  disconnectedCallback(): void {
    this.stop?.();
    this.stop = null;
  }

  attributeChangedCallback(name: string): void {
    if (name === 'since') {
      this.since = parseSince(this.getAttribute('since'));
    }
    if (this.isConnected) this.render();
  }

  private render(): void {
    const mapped = riskLevel(this.getAttribute('risk'));
    const state =
      this.getAttribute('state') ?? (mapped ? `risk-${mapped}` : '');
    this.querySelector('.uk-risk')?.remove();
    const level = state.startsWith('risk-')
      ? (state.slice(5) as RiskLevel)
      : null;
    if (level && level in RISK) {
      this.dataset.state = state;
      this.dataset.tone = RISK[level].tone;
      this.glyph.hidden = true;
      this.glyph.after(riskBars(level));
      this.word.textContent = this.getAttribute('label') ?? RISK[level].label;
      this.renderTimer(Date.now());
      return;
    }
    if (state === 'tag') {
      this.dataset.state = 'tag';
      this.dataset.tone = 'tag';
      this.glyph.hidden = true;
      this.word.textContent = this.getAttribute('label') ?? '';
      this.renderTimer(Date.now());
      return;
    }
    this.glyph.hidden = false;
    const info = stateInfo(this.getAttribute('state'));
    this.dataset.state = info.id;
    this.dataset.tone = info.tone;
    this.glyph.setAttribute('state', info.id);
    this.glyph.dataset.state = info.id;
    this.word.textContent = this.getAttribute('label') ?? info.label;
    this.renderTimer(Date.now());
  }

  private renderTimer(now: number): void {
    const since = this.since;
    if (since == null) {
      this.timer.hidden = true;
      delete this.dataset.overdue;
      return;
    }
    const age = now - since;
    this.timer.hidden = false;
    this.timer.textContent = formatAge(age);
    const overdue = Number(this.getAttribute('overdue-after'));
    if (overdue > 0 && age >= overdue * 1000) this.dataset.overdue = '';
    else delete this.dataset.overdue;
  }
}

define('uk-state-label', StateLabel);

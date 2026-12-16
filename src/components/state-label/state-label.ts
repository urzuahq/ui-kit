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
 */
export class StateLabel extends HTMLElement {
  static observedAttributes = ['state', 'label', 'since', 'overdue-after'];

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
    const state = this.getAttribute('state') ?? '';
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

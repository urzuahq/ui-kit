import { define, el } from '../../core/dom';
import { usageLevel } from '../usage-meter/usage-meter';

export interface SpendShare {
  name: string;
  amount: number;
}

const LEVEL_TEXT = { ok: '', warn: 'getting close', high: 'near limit' };

export function money(
  amount: number,
  currency: string,
  locale?: string,
  whole = false
): string {
  const digits = whole && Number.isInteger(amount) ? 0 : 2;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(amount);
  } catch {
    return `${amount.toFixed(digits)} ${currency}`;
  }
}

function num(value: string | null): number | null {
  if (value === null || value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * `<uk-spend-meter budget="50" spent="31.4" currency="USD" breakdown='[{"name":"Atlas","amount":14.2}]'>`
 * Renders `.uk-spend`: "$31.40 of $50 · 63%", a budget bar, "Over budget by
 * $4.10" when spent passes it, and a stacked per-agent bar with a legend that
 * names every series. A child `.uk-spend__trend` (for a sparkline) is kept.
 */
export class SpendMeter extends HTMLElement {
  static observedAttributes = [
    'budget',
    'spent',
    'currency',
    'locale',
    'label',
    'breakdown',
  ];

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.render();
  }

  get breakdown(): SpendShare[] {
    try {
      const parsed: unknown = JSON.parse(
        this.getAttribute('breakdown') ?? '[]'
      );
      return Array.isArray(parsed)
        ? (parsed as SpendShare[]).filter(
            s => s && typeof s.name === 'string' && s.amount > 0
          )
        : [];
    } catch {
      return [];
    }
  }

  set breakdown(value: SpendShare[]) {
    this.setAttribute('breakdown', JSON.stringify(value));
  }

  private render(): void {
    const currency = this.getAttribute('currency') ?? 'USD';
    const locale = this.getAttribute('locale') ?? undefined;
    const shares = this.breakdown;
    const sum = shares.reduce((t, s) => t + s.amount, 0);
    const spent = num(this.getAttribute('spent')) ?? sum;
    const budget = num(this.getAttribute('budget'));
    const hasBudget = budget !== null && budget > 0;
    const used = hasBudget ? spent / budget : 0;
    const over = hasBudget && spent > budget;
    const level = over ? 'over' : usageLevel(used);

    this.classList.add('uk-spend');
    this.dataset.level = hasBudget ? level : 'ok';
    const trend = this.querySelector<HTMLElement>('.uk-spend__trend');

    const figures = el(
      'p',
      { class: 'uk-spend__figures' },
      el(
        'span',
        { class: 'uk-spend__label' },
        this.getAttribute('label') ?? 'Today'
      ),
      el('span', { class: 'uk-spend__amount' }, money(spent, currency, locale))
    );
    if (hasBudget) {
      figures.append(
        ' of ',
        el(
          'span',
          { class: 'uk-spend__budget' },
          money(budget, currency, locale, true)
        ),
        ' · ',
        el('span', { class: 'uk-spend__pct' }, `${Math.round(used * 100)}%`)
      );
    }
    const parts: Node[] = [figures];

    if (hasBudget) {
      const word = over
        ? `Over budget by ${money(spent - budget, currency, locale)}`
        : LEVEL_TEXT[usageLevel(used)];
      if (word) parts.push(el('p', { class: 'uk-spend__status' }, word));
      const bar = el(
        'div',
        {
          class: 'uk-spend__bar',
          role: 'meter',
          'aria-label': 'Spend against budget',
          'aria-valuemin': '0',
          'aria-valuemax': String(budget),
          'aria-valuenow': String(Math.min(spent, budget)),
          'aria-valuetext': `${money(spent, currency, locale)} of ${money(budget, currency, locale, true)}`,
          style: `--uk-spend: ${Math.min(100, Math.round(used * 100))}%`,
        },
        el('span', { class: 'uk-spend__fill' })
      );
      parts.push(bar);
    }

    if (shares.length > 0) {
      const total = sum;
      parts.push(
        el(
          'div',
          {
            class: 'uk-spend__stack',
            role: 'img',
            'aria-label': `Spend by agent: ${shares
              .map(s => `${s.name} ${money(s.amount, currency, locale)}`)
              .join(', ')}`,
          },
          ...shares.map((s, i) =>
            el('span', {
              class: 'uk-spend__seg',
              'data-series': String((i % 8) + 1),
              style: `--uk-share: ${s.amount}`,
              title: s.name,
            })
          )
        ),
        el(
          'ul',
          { class: 'uk-spend__legend' },
          ...shares.map((s, i) =>
            el(
              'li',
              { class: 'uk-spend__item' },
              el('span', {
                class: 'uk-spend__swatch',
                'data-series': String((i % 8) + 1),
                'aria-hidden': 'true',
              }),
              el('span', { class: 'uk-spend__name' }, s.name),
              el(
                'span',
                { class: 'uk-spend__share' },
                `${money(s.amount, currency, locale)} · ${Math.round((s.amount / total) * 100)}%`
              )
            )
          )
        )
      );
    }

    parts.push(trend ?? el('div', { class: 'uk-spend__trend' }));
    this.replaceChildren(...parts);
  }
}

define('uk-spend-meter', SpendMeter);

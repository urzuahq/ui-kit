import { define, el } from '../../core/dom';
import { money } from '../spend/spend';

function num(value: string | null): number | null {
  if (value === null || value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Visible text and full spoken text for an amount in currency, or in `unit` when one is given. */
export function formatCost(
  amount: number,
  currency: string,
  unit: string | null,
  locale?: string
): { short: string; full: string } {
  if (unit) {
    const short = new Intl.NumberFormat(locale, {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
    const full = new Intl.NumberFormat(locale).format(amount);
    return { short: `${short} ${unit}`, full: `${full} ${unit}` };
  }
  if (amount > 0 && amount < 0.01) {
    const text = `<${money(0.01, currency, locale)}`;
    return { short: text, full: `less than ${money(0.01, currency, locale)}` };
  }
  const text = money(amount, currency, locale);
  return { short: text, full: text };
}

/**
 * `<uk-item-cost amount="0.42" currency="USD" estimate>` renders `.uk-cost`:
 * "≈$0.42" in tabular numerals, with "Estimated cost $0.42" for screen
 * readers. `unit="tokens"` shows a count ("12.4k tokens") instead of money.
 * `label` replaces the "Cost" word. Without an amount it reads "Cost unknown".
 * Put it beside an approval item or in a card's head. The same markup works
 * without JS:
 * `<span class="uk-cost"><span aria-hidden="true">≈$0.42</span><span class="uk-sr-only">Estimated cost $0.42</span></span>`.
 */
export class ItemCost extends HTMLElement {
  static observedAttributes = [
    'amount',
    'currency',
    'unit',
    'estimate',
    'label',
    'locale',
  ];

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.render();
  }

  private render(): void {
    this.classList.add('uk-cost');
    const amount = num(this.getAttribute('amount'));
    const estimate = this.hasAttribute('estimate');
    const word =
      this.getAttribute('label') ?? (estimate ? 'Estimated cost' : 'Cost');
    if (amount === null) {
      this.dataset.unknown = '';
      this.replaceChildren(
        el('span', { 'aria-hidden': 'true' }, 'No estimate'),
        el('span', { class: 'uk-sr-only' }, `${word} unknown`)
      );
      return;
    }
    delete this.dataset.unknown;
    const { short, full } = formatCost(
      amount,
      this.getAttribute('currency') ?? 'USD',
      this.getAttribute('unit'),
      this.getAttribute('locale') ?? undefined
    );
    const visible = el('span', {
      class: 'uk-cost__value',
      'aria-hidden': 'true',
    });
    if (estimate) visible.append(el('span', { class: 'uk-cost__marker' }, '≈'));
    visible.append(short);
    this.replaceChildren(
      visible,
      el('span', { class: 'uk-sr-only' }, `${word} ${full}`)
    );
  }
}

define('uk-item-cost', ItemCost);

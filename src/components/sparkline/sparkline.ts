import { define } from '../../core/dom';

export type Trend = 'rising' | 'falling' | 'flat';

const SVG_NS = 'http://www.w3.org/2000/svg';
const W = 100;
const H = 24;
const PAD = 3;

export function parseValues(raw: string | null): number[] {
  return (raw ?? '')
    .split(',')
    .map(v => v.trim())
    .filter(v => v !== '')
    .map(Number)
    .filter(Number.isFinite);
}

/** Compares the last value with the first against the range: a move under 10% of it is flat. */
export function trendOf(values: readonly number[]): Trend {
  if (values.length < 2) return 'flat';
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const delta = (values[values.length - 1] as number) - (values[0] as number);
  if (range === 0 || Math.abs(delta) < range * 0.1) return 'flat';
  return delta > 0 ? 'rising' : 'falling';
}

export function summary(values: readonly number[], label: string): string {
  if (values.length === 0) return `${label}: no data`;
  const last = values[values.length - 1];
  return `${label}: last ${last}, min ${Math.min(...values)}, max ${Math.max(...values)}, ${trendOf(values)}`;
}

function point(
  values: readonly number[],
  i: number,
  min: number,
  range: number
): [number, number] {
  const x = values.length === 1 ? W / 2 : (i / (values.length - 1)) * W;
  const y =
    range === 0
      ? H / 2
      : PAD + (1 - ((values[i] as number) - min) / range) * (H - PAD * 2);
  return [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
}

function node<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>
): SVGElementTagNameMap[K] {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

/**
 * `<uk-sparkline values="3,5,4,8,6" label="Tool calls per minute" area dot extremes tone="working">`
 * An inline SVG sized by CSS (`--uk-sparkline-width` / `-height`). The svg
 * carries `role="img"` and a label that says the numbers in words, so the
 * line is never the only way to read it.
 */
export class Sparkline extends HTMLElement {
  static observedAttributes = [
    'values',
    'label',
    'tone',
    'area',
    'dot',
    'extremes',
  ];

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.render();
  }

  get values(): number[] {
    return parseValues(this.getAttribute('values'));
  }

  set values(value: readonly number[]) {
    this.setAttribute('values', value.join(','));
  }

  private render(): void {
    const values = this.values;
    const label = this.getAttribute('label') ?? 'Trend';
    this.classList.add('uk-sparkline');
    const tone = this.getAttribute('tone');
    if (tone) this.dataset.tone = tone;
    else delete this.dataset.tone;
    this.toggleAttribute('data-empty', values.length === 0);
    if (values.length === 0) {
      this.replaceChildren();
      return;
    }

    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min;
    const pts = values.map((_, i) => point(values, i, min, range));
    const list = pts.map(([x, y]) => `${x},${y}`).join(' ');

    const svg = node('svg', {
      class: 'uk-sparkline__svg',
      viewBox: `0 0 ${W} ${H}`,
      preserveAspectRatio: 'none',
      role: 'img',
      'aria-label': summary(values, label),
    });
    if (this.hasAttribute('area') && values.length > 1) {
      svg.append(
        node('polygon', {
          class: 'uk-sparkline__area',
          points: `${list} ${W},${H} 0,${H}`,
        })
      );
    }
    svg.append(
      values.length > 1
        ? node('polyline', { class: 'uk-sparkline__line', points: list })
        : node('path', {
            class: 'uk-sparkline__line',
            d: `M0,${pts[0]?.[1]} H${W}`,
          })
    );
    // A zero-length round-capped path stays a circle however the svg is stretched.
    const dot = (kind: string, i: number): SVGElement => {
      const [x, y] = pts[i] as [number, number];
      return node('path', {
        class: 'uk-sparkline__dot',
        'data-kind': kind,
        d: `M${x},${y} h0`,
      });
    };
    if (this.hasAttribute('extremes') && range > 0) {
      svg.append(
        dot('min', values.indexOf(min)),
        dot('max', values.indexOf(max))
      );
    }
    if (this.hasAttribute('dot')) svg.append(dot('last', values.length - 1));
    this.replaceChildren(svg);
  }
}

define('uk-sparkline', Sparkline);

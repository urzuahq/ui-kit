export type Placement = 'top' | 'bottom' | 'top-start' | 'bottom-start';

const MARGIN = 8;

/**
 * Pins `floating` next to `anchor` with `position: fixed`. Flips to the other
 * side when the preferred one lacks room and the other has more.
 */
export function place(
  anchor: Element,
  floating: HTMLElement,
  placement: Placement = 'bottom-start',
  gap = 6
): 'top' | 'bottom' {
  const a = anchor.getBoundingClientRect();
  const f = floating.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const start = placement.endsWith('-start');
  const above = a.top - gap;
  const below = vh - a.bottom - gap;
  let side: 'top' | 'bottom' = placement.startsWith('top') ? 'top' : 'bottom';
  if (side === 'top' && f.height > above && below > above) side = 'bottom';
  else if (side === 'bottom' && f.height > below && above > below) side = 'top';
  const wanted = start ? a.left : a.left + a.width / 2 - f.width / 2;
  const left = Math.max(MARGIN, Math.min(wanted, vw - f.width - MARGIN));
  const top = side === 'top' ? a.top - gap - f.height : a.bottom + gap;
  const s = floating.style;
  s.position = 'fixed';
  s.inset = 'auto';
  s.margin = '0';
  s.left = `${left}px`;
  s.top = `${Math.max(MARGIN, top)}px`;
  floating.dataset.side = side;
  return side;
}

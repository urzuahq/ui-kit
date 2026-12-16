import { define, nextId, whenParsed } from '../../core/dom';
import { openLayer } from '../../core/layer';
import { place } from '../../core/position';

const DELAY = 500;

interface Hit {
  target: Element;
  tip: HTMLElement;
  text: string | null;
}

let sharedTip: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let active: (Hit & { release: () => void }) | null = null;

function shared(): HTMLElement {
  if (!sharedTip?.isConnected) {
    sharedTip = document.createElement('div');
    sharedTip.className = 'uk-tooltip';
    sharedTip.id = nextId('uk-tooltip');
    sharedTip.setAttribute('role', 'tooltip');
    sharedTip.hidden = true;
    document.body.append(sharedTip);
  }
  return sharedTip;
}

function describe(target: Element, id: string, on: boolean): void {
  const ids = (target.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .filter(Boolean);
  const next = on ? [...new Set([...ids, id])] : ids.filter(x => x !== id);
  if (next.length) target.setAttribute('aria-describedby', next.join(' '));
  else target.removeAttribute('aria-describedby');
}

function resolve(node: Element | null): Hit | null {
  for (let n = node; n; n = n.parentElement) {
    const text = n.getAttribute('data-tooltip');
    if (text) return { target: n, tip: shared(), text };
    if (n.id) {
      const tip = [
        ...document.querySelectorAll<HTMLElement>('uk-tooltip'),
      ].find(t => t.getAttribute('for') === n.id);
      if (tip) return { target: n, tip, text: null };
    }
  }
  return null;
}

function hide(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!active) return;
  const { tip, target, text, release } = active;
  active = null;
  tip.hidden = true;
  if (text !== null) describe(target, tip.id, false);
  release();
}

function show(hit: Hit): void {
  hide();
  const { tip, target, text } = hit;
  if (text !== null) {
    tip.textContent = text;
    describe(target, tip.id, true);
  }
  tip.hidden = false;
  place(target, tip, 'top');
  active = { ...hit, release: openLayer(hide) };
}

function schedule(hit: Hit): void {
  if (active?.target === hit.target) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => show(hit), DELAY);
}

function onOver(event: Event): void {
  if ((event as PointerEvent).pointerType === 'touch') return;
  const hit = resolve(event.target as Element | null);
  if (hit) schedule(hit);
}

function onOut(event: Event): void {
  const hit = resolve(event.target as Element | null);
  if (!hit) return;
  const to = (event as PointerEvent).relatedTarget as Node | null;
  if (to && hit.target.contains(to)) return;
  if (!active || active.target === hit.target) hide();
}

function onFocusIn(event: Event): void {
  const hit = resolve(event.target as Element | null);
  if (hit) show(hit);
}

function onFocusOut(event: Event): void {
  if (resolve(event.target as Element | null)) hide();
}

if (typeof document !== 'undefined') {
  const root = document.documentElement;
  if (!root.hasAttribute('data-uk-tooltips')) {
    root.setAttribute('data-uk-tooltips', '');
    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerout', onOut);
    document.addEventListener('pointerdown', hide);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
  }
}

/**
 * `<uk-tooltip for="id" hidden>Text</uk-tooltip>` describes the element with
 * that id. `[data-tooltip="Text"]` does the same with one shared bubble.
 * Hover shows after 500ms, focus at once; Esc, blur and leaving hide it.
 */
export class Tooltip extends HTMLElement {
  connectedCallback(): void {
    this.classList.add('uk-tooltip');
    this.setAttribute('role', 'tooltip');
    if (!this.id) this.id = nextId('uk-tooltip');
    if (active?.tip !== this) this.hidden = true;
    whenParsed(() => {
      const target = document.getElementById(this.getAttribute('for') ?? '');
      if (target) describe(target, this.id, true);
    });
  }

  disconnectedCallback(): void {
    if (active?.tip === this) hide();
  }
}

define('uk-tooltip', Tooltip);

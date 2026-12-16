/**
 * Key combos are written like "mod+shift+u". `mod` is ⌘ on Apple platforms
 * and Ctrl elsewhere; `ctrl` is always the Control key.
 */
export interface Combo {
  key: string;
  mod: boolean;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
}

export function isApple(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
}

const KEY_ALIASES: Record<string, string> = {
  esc: 'escape',
  return: 'enter',
  up: 'arrowup',
  down: 'arrowdown',
  left: 'arrowleft',
  right: 'arrowright',
  space: ' ',
  del: 'backspace',
};

export function parseCombo(combo: string): Combo {
  const parts = combo.toLowerCase().split('+');
  const raw = parts.pop() ?? '';
  const key = KEY_ALIASES[raw] ?? (raw === '' ? '+' : raw);
  return {
    key,
    mod: parts.includes('mod'),
    ctrl: parts.includes('ctrl'),
    shift: parts.includes('shift'),
    alt: parts.includes('alt'),
  };
}

function eventKey(event: KeyboardEvent): string {
  // Shifted digits and letters report the shifted character; fall back to the physical key.
  if (/^Digit\d$/.test(event.code)) return event.code.slice(5);
  if (/^Key[A-Z]$/.test(event.code)) return event.code.slice(3).toLowerCase();
  if (event.code === 'Slash') return '/';
  return event.key.toLowerCase();
}

/** True while an input method is composing; Enter then confirms a candidate, not a shortcut. */
export function isComposing(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === 229;
}

export function matches(
  event: KeyboardEvent,
  combo: string | Combo,
  apple: boolean = isApple()
): boolean {
  if (isComposing(event)) return false;
  const c = typeof combo === 'string' ? parseCombo(combo) : combo;
  const wantMeta = apple ? c.mod : false;
  const wantCtrl = apple ? c.ctrl : c.mod || c.ctrl;
  // On non-Apple platforms ⌃⌘ collapses to Ctrl+Alt so it stays distinct from Ctrl.
  const wantAlt = c.alt || (!apple && c.mod && c.ctrl);
  if (event.metaKey !== wantMeta) return false;
  if (event.ctrlKey !== wantCtrl) return false;
  if (event.altKey !== wantAlt) return false;
  const key = eventKey(event);
  if (c.key === '?') return key === '?' || (event.shiftKey && key === '/');
  if (event.shiftKey !== c.shift) return false;
  return key === c.key;
}

const GLYPHS: Record<string, string> = {
  escape: 'Esc',
  enter: '↵',
  arrowup: '↑',
  arrowdown: '↓',
  arrowleft: '←',
  arrowright: '→',
  ' ': 'Space',
  backspace: '⌫',
  tab: 'Tab',
};

/** Human label: "⌘⇧U" on Apple, "Ctrl+Shift+U" elsewhere. */
export function comboLabel(combo: string, apple: boolean = isApple()): string {
  const c = parseCombo(combo);
  const key = GLYPHS[c.key] ?? c.key.toUpperCase();
  if (apple) {
    return `${c.ctrl ? '⌃' : ''}${c.alt ? '⌥' : ''}${c.shift ? '⇧' : ''}${c.mod ? '⌘' : ''}${key}`;
  }
  const mods = [
    c.mod || c.ctrl ? 'Ctrl' : '',
    c.alt || (c.mod && c.ctrl) ? 'Alt' : '',
    c.shift ? 'Shift' : '',
  ].filter(Boolean);
  return [...mods, key].join('+');
}

export interface Binding {
  id: string;
  combos: string[];
  label: string;
  group: 'Move' | 'Answer' | 'Act' | 'Jump' | 'Find';
}

/** The kit's keyboard map. Components read it, so docs and behaviour never drift. */
export const KEYMAP: readonly Binding[] = [
  { id: 'next', combos: ['j', 'arrowdown'], label: 'Next item', group: 'Move' },
  {
    id: 'prev',
    combos: ['k', 'arrowup'],
    label: 'Previous item',
    group: 'Move',
  },
  {
    id: 'jump-row',
    combos: ['mod+1'],
    label: 'Jump to row 1–9 (hold the modifier for hints)',
    group: 'Move',
  },
  { id: 'pick', combos: ['1'], label: 'Pick option 1–9', group: 'Answer' },
  {
    id: 'confirm',
    combos: ['enter'],
    label: 'Confirm or open',
    group: 'Answer',
  },
  { id: 'peek', combos: ['space'], label: 'Peek inline', group: 'Answer' },
  {
    id: 'escape',
    combos: ['escape'],
    label: 'Undo, then close peek, then clear selection',
    group: 'Answer',
  },
  { id: 'clear', combos: ['e'], label: 'Clear the card', group: 'Act' },
  {
    id: 'remove',
    combos: ['backspace'],
    label: 'Remove (press twice)',
    group: 'Act',
  },
  { id: 'merge', combos: ['mod+shift+m'], label: 'Merge', group: 'Act' },
  { id: 'archive', combos: ['mod+shift+a'], label: 'Archive', group: 'Act' },
  {
    id: 'latest-needs',
    combos: ['mod+shift+u'],
    label: 'Jump to the latest needs-you',
    group: 'Jump',
  },
  {
    id: 'to-back',
    combos: ['ctrl+mod+u'],
    label: 'Send to the back of the queue',
    group: 'Jump',
  },
  { id: 'palette', combos: ['mod+k'], label: 'Command palette', group: 'Find' },
  {
    id: 'shortcuts',
    combos: ['mod+/'],
    label: 'Shortcut sheet',
    group: 'Find',
  },
];

export function bindingFor(
  event: KeyboardEvent,
  apple: boolean = isApple()
): Binding | null {
  for (const binding of KEYMAP) {
    if (binding.id === 'jump-row' || binding.id === 'pick') continue;
    if (binding.combos.some(c => matches(event, c, apple))) return binding;
  }
  return null;
}

/** Digit 1–9 with no modifiers, or with mod when `withMod`; otherwise null. */
export function digitOf(
  event: KeyboardEvent,
  withMod = false,
  apple: boolean = isApple()
): number | null {
  if (isComposing(event)) return null;
  const m = /^Digit([1-9])$/.exec(event.code) ?? /^([1-9])$/.exec(event.key);
  if (!m?.[1]) return null;
  const mod = apple ? event.metaKey : event.ctrlKey;
  if (withMod !== mod || event.altKey || event.shiftKey) return null;
  if (!withMod && (event.metaKey || event.ctrlKey)) return null;
  return Number(m[1]);
}

type EscapeLayer = () => boolean | void;
const escapeLayers: EscapeLayer[] = [];

/**
 * Esc is layered: the most recent layer handles it first (undo, then close
 * peek, then clear). A layer returning `false` passes Esc down.
 */
export function pushEscape(layer: EscapeLayer): () => void {
  escapeLayers.push(layer);
  return () => {
    const i = escapeLayers.lastIndexOf(layer);
    if (i >= 0) escapeLayers.splice(i, 1);
  };
}

export function handleEscape(): boolean {
  for (let i = escapeLayers.length - 1; i >= 0; i -= 1) {
    const layer = escapeLayers[i];
    if (layer && layer() !== false) return true;
  }
  return false;
}

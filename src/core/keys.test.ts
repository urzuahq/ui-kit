import { afterEach, describe, expect, it } from 'vitest';

import { comboLabel, digitOf, handleEscape, matches, pushEscape } from './keys';

const ev = (init: KeyboardEventInit): KeyboardEvent =>
  new KeyboardEvent('keydown', init);

describe('matches', () => {
  it('maps mod to ⌘ on Apple and Ctrl elsewhere', () => {
    const e = ev({ key: 'k', code: 'KeyK', metaKey: true });
    expect(matches(e, 'mod+k', true)).toBe(true);
    expect(matches(e, 'mod+k', false)).toBe(false);
    expect(
      matches(ev({ key: 'k', code: 'KeyK', ctrlKey: true }), 'mod+k', false)
    ).toBe(true);
  });

  it('distinguishes ⌃⌘U from ⌘⇧U', () => {
    const toBack = ev({ key: 'u', code: 'KeyU', metaKey: true, ctrlKey: true });
    expect(matches(toBack, 'ctrl+mod+u', true)).toBe(true);
    expect(matches(toBack, 'mod+shift+u', true)).toBe(false);
    const linux = ev({ key: 'u', code: 'KeyU', ctrlKey: true, altKey: true });
    expect(matches(linux, 'ctrl+mod+u', false)).toBe(true);
  });

  it('requires exact modifiers for plain keys', () => {
    expect(matches(ev({ key: 'j', code: 'KeyJ' }), 'j', false)).toBe(true);
    expect(
      matches(ev({ key: 'j', code: 'KeyJ', ctrlKey: true }), 'j', false)
    ).toBe(false);
  });
});

describe('comboLabel', () => {
  it('uses symbols on Apple and words elsewhere', () => {
    expect(comboLabel('mod+shift+u', true)).toBe('⇧⌘U');
    expect(comboLabel('mod+shift+u', false)).toBe('Ctrl+Shift+U');
    expect(comboLabel('ctrl+mod+u', true)).toBe('⌃⌘U');
    expect(comboLabel('escape', true)).toBe('Esc');
  });
});

describe('digitOf', () => {
  it('reads plain and modified digits separately', () => {
    expect(digitOf(ev({ key: '3', code: 'Digit3' }), false, false)).toBe(3);
    expect(
      digitOf(ev({ key: '3', code: 'Digit3', ctrlKey: true }), false, false)
    ).toBeNull();
    expect(
      digitOf(ev({ key: '3', code: 'Digit3', ctrlKey: true }), true, false)
    ).toBe(3);
    expect(digitOf(ev({ key: '0', code: 'Digit0' }), false, false)).toBeNull();
  });
});

describe('escape layers', () => {
  const pops: (() => void)[] = [];
  afterEach(() => pops.splice(0).forEach(p => p()));

  it('runs the newest layer first and can pass through', () => {
    const calls: string[] = [];
    pops.push(
      pushEscape(() => {
        calls.push('peek');
      })
    );
    pops.push(
      pushEscape(() => {
        calls.push('pass');
        return false;
      })
    );
    expect(handleEscape()).toBe(true);
    expect(calls).toEqual(['pass', 'peek']);
  });

  it('reports when nothing handled it', () => {
    expect(handleEscape()).toBe(false);
  });
});

describe('input methods', () => {
  it('ignores every shortcut while composing', () => {
    expect(
      matches(ev({ key: 'Enter', code: 'Enter', isComposing: true }), 'enter')
    ).toBe(false);
    expect(
      matches(ev({ key: 'Process', code: 'KeyN', keyCode: 229 }), 'n')
    ).toBe(false);
    expect(
      digitOf(ev({ key: '1', code: 'Digit1', isComposing: true }))
    ).toBeNull();
  });
});

import './sheet';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { UkSheet } from './sheet';

let wide = false;
let onChange: (() => void)[] = [];

beforeEach(() => {
  wide = false;
  onChange = [];
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return wide;
    },
    addEventListener: (_: string, fn: () => void) => onChange.push(fn),
    removeEventListener: (_: string, fn: () => void) => {
      onChange = onChange.filter(f => f !== fn);
    },
  }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

function mount(id = 'notes'): UkSheet {
  return render(`
    <uk-sheet id="${id}"><dialog class="uk-sheet">
      <div class="uk-sheet__body"><textarea></textarea></div>
      <button data-sheet-close value="save">Save</button>
      <button data-sheet-open="share">Share</button>
    </dialog></uk-sheet>`) as UkSheet;
}

const tick = (): Promise<void> => new Promise(r => setTimeout(r, 0));

describe('<uk-sheet>', () => {
  it('is modal when narrow and not when wide', () => {
    const sheet = mount();
    const modal = vi.spyOn(sheet.dialog!, 'showModal');
    const panel = vi.spyOn(sheet.dialog!, 'show');
    sheet.open();
    expect(modal).toHaveBeenCalledOnce();
    sheet.close();
    wide = true;
    sheet.open();
    expect(panel).toHaveBeenCalledOnce();
    expect(modal).toHaveBeenCalledOnce();
  });

  it('toggles from its trigger and reports the close value', async () => {
    const sheet = mount();
    const trigger = render('<button data-sheet-open="notes">Notes</button>');
    const values: string[] = [];
    sheet.addEventListener('uk-close', e =>
      values.push((e as CustomEvent).detail.returnValue)
    );
    trigger.click();
    expect(sheet.isOpen).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    sheet.querySelector<HTMLElement>('[value="save"]')!.click();
    await tick();
    expect(values).toEqual(['save']);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    trigger.click();
    trigger.click();
    expect(sheet.isOpen).toBe(false);
  });

  it('closes on Esc as a panel', () => {
    wide = true;
    const sheet = mount();
    sheet.open();
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    );
    expect(sheet.isOpen).toBe(false);
  });

  it('replaces another open sheet', () => {
    const notes = mount('notes');
    const share = mount('share');
    notes.open();
    notes.querySelector<HTMLElement>('[data-sheet-open]')!.click();
    expect(notes.isOpen).toBe(false);
    expect(share.isOpen).toBe(true);
  });

  it('swaps shape while open without reporting a close', async () => {
    const sheet = mount();
    const closed = vi.fn();
    sheet.addEventListener('uk-close', closed);
    sheet.open();
    const text = sheet.querySelector('textarea')!;
    text.value = 'Half a thought';
    text.focus();
    wide = true;
    for (const fn of onChange) fn();
    await tick();
    expect(sheet.isOpen).toBe(true);
    expect(closed).not.toHaveBeenCalled();
    expect(text.value).toBe('Half a thought');
    expect(document.activeElement).toBe(text);
  });
});

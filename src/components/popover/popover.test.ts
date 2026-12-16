import './popover';

import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import type { Popover } from './popover';

afterEach(() => document.body.replaceChildren());

function mount(): Popover {
  return render(`
    <uk-popover>
      <button class="uk-btn" popovertarget="pop-a">Session details</button>
      <div class="uk-popover" id="pop-a" popover>
        <p>billing-worker on devbox2</p>
        <button id="inner">Copy id</button>
      </div>
    </uk-popover>`) as Popover;
}

describe('<uk-popover>', () => {
  it('wires aria on the trigger and starts closed', () => {
    const pop = mount();
    const trigger = pop.querySelector('button') as HTMLElement;
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-controls')).toBe('pop-a');
    expect(pop.isOpen).toBe(false);
  });

  it('opens from the trigger, dismisses on outside press and Esc', () => {
    const pop = mount();
    const trigger = pop.querySelector('button') as HTMLElement;
    const panel = pop.querySelector('.uk-popover') as HTMLElement;
    trigger.click();
    expect(pop.isOpen).toBe(true);
    expect(panel.hidden).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(pop.isOpen).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    pop.open();
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    );
    expect(pop.isOpen).toBe(false);
    expect(panel.hidden).toBe(true);
  });

  it('returns focus to the trigger when focus was inside', () => {
    const pop = mount();
    const trigger = pop.querySelector('button') as HTMLElement;
    pop.open();
    (pop.querySelector('#inner') as HTMLElement).focus();
    pop.close();
    expect(document.activeElement).toBe(trigger);
  });
});

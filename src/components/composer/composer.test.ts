import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { handleEscape, isApple } from '../../core/keys';
import { render } from '../../test-utils';
import { type Composer, formatSize, type SendDetail } from './composer';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(attrs = ''): {
  composer: Composer;
  input: HTMLTextAreaElement;
  sent: SendDetail[];
} {
  const composer = render(`<uk-composer ${attrs}></uk-composer>`) as Composer;
  const sent: SendDetail[] = [];
  composer.addEventListener('uk-send', e =>
    sent.push((e as CustomEvent<SendDetail>).detail)
  );
  return {
    composer,
    input: composer.querySelector('.uk-composer__input') as HTMLTextAreaElement,
    sent,
  };
}

function type(input: HTMLTextAreaElement, text: string): void {
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function press(
  input: HTMLElement,
  key: string,
  init: KeyboardEventInit = {}
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  input.dispatchEvent(event);
  return event;
}

const mod = (): KeyboardEventInit =>
  isApple() ? { metaKey: true } : { ctrlKey: true };

describe('<uk-composer>', () => {
  it('builds the input, send button and hint', () => {
    const { composer, input } = mount();
    expect(input.getAttribute('aria-label')).toBe('Reply');
    const send = composer.querySelector(
      '.uk-composer__send'
    ) as HTMLButtonElement;
    expect(send.textContent).toBe('Send');
    expect(send.disabled).toBe(true);
    expect(composer.querySelector('.uk-composer__hint')?.textContent).toMatch(
      /to send/
    );
  });

  it('sends on mod+Enter, clears, and leaves Enter as a newline', () => {
    const { input, sent } = mount();
    type(input, '  looks good, merge it  ');
    const enter = press(input, 'Enter');
    expect(enter.defaultPrevented).toBe(false);
    expect(sent).toHaveLength(0);
    const combo = press(input, 'Enter', mod());
    expect(combo.defaultPrevented).toBe(true);
    expect(sent).toEqual([{ text: 'looks good, merge it', attachments: [] }]);
    expect(input.value).toBe('');
  });

  it('sends from the button and ignores empty replies', () => {
    const { composer, input, sent } = mount();
    const send = composer.querySelector(
      '.uk-composer__send'
    ) as HTMLButtonElement;
    press(input, 'Enter', mod());
    expect(sent).toHaveLength(0);
    type(input, 'go');
    expect(send.disabled).toBe(false);
    send.click();
    expect(sent).toHaveLength(1);
  });

  it('keeps the draft when uk-send is cancelled', () => {
    const { composer, input } = mount();
    composer.addEventListener('uk-send', e => e.preventDefault());
    type(input, 'draft');
    composer.send();
    expect(input.value).toBe('draft');
  });

  it('shows a disabled Sending state', () => {
    const { composer, input, sent } = mount();
    type(input, 'go');
    composer.sending = true;
    const send = composer.querySelector(
      '.uk-composer__send'
    ) as HTMLButtonElement;
    expect(send.textContent).toBe('Sending…');
    expect(send.disabled).toBe(true);
    expect(input.readOnly).toBe(true);
    press(input, 'Enter', mod());
    expect(sent).toHaveLength(0);
    composer.sending = false;
    expect(send.textContent).toBe('Send');
    expect(input.readOnly).toBe(false);
  });

  it('counts characters when maxlength is set', () => {
    const { composer, input } = mount('maxlength="100"');
    const count = composer.querySelector('.uk-composer__count') as HTMLElement;
    expect(input.maxLength).toBe(100);
    type(input, 'x'.repeat(40));
    expect(count.hidden).toBe(false);
    expect(count.textContent).toBe('40 / 100');
    type(input, 'x'.repeat(95));
    expect(count.textContent).toBe('95 / 100 · near limit');
  });

  it('hides the counter without maxlength', () => {
    const { composer } = mount();
    expect(
      (composer.querySelector('.uk-composer__count') as HTMLElement).hidden
    ).toBe(true);
  });

  describe('attachments', () => {
    it('adds and removes chips with sizes', () => {
      const { composer, input, sent } = mount();
      composer.addAttachment({ name: 'trace.log', size: 2048 });
      composer.addAttachment({ name: 'big.zip', size: 5 * 1024 * 1024 });
      const chips = composer.querySelectorAll('.uk-composer__file');
      expect(chips).toHaveLength(2);
      expect(chips[0]?.textContent).toContain('trace.log');
      expect(chips[0]?.textContent).toContain('2.0 KB');
      expect(chips[1]?.textContent).toContain('5.0 MB');
      const remove = chips[0]?.querySelector('button') as HTMLButtonElement;
      expect(remove.getAttribute('aria-label')).toBe('Remove trace.log');
      remove.click();
      expect(composer.attachments.map(a => a.name)).toEqual(['big.zip']);
      composer.send();
      expect(sent[0]?.attachments).toEqual([
        { name: 'big.zip', size: 5 * 1024 * 1024 },
      ]);
      expect(composer.attachments).toEqual([]);
      expect(input.value).toBe('');
    });

    it('lets an attachment alone be sent', () => {
      const { composer } = mount();
      const send = composer.querySelector(
        '.uk-composer__send'
      ) as HTMLButtonElement;
      composer.addAttachment({ name: 'a.txt', size: 10 });
      expect(send.disabled).toBe(false);
    });

    it('adopts server-rendered chips and a slash draft', () => {
      const composer = render(
        `<uk-composer data-commands="/stop,/status"><ul class="uk-composer__attachments"><li class="uk-composer__file" data-size="2048"><span class="uk-composer__name">trace.log</span></li></ul><textarea class="uk-composer__input">/st</textarea></uk-composer>`
      ) as Composer;
      expect(composer.attachments).toEqual([{ name: 'trace.log', size: 2048 }]);
      expect(
        (composer.querySelector('.uk-composer__commands') as HTMLElement).hidden
      ).toBe(false);
    });

    it('formats sizes', () => {
      expect(formatSize(12)).toBe('12 B');
      expect(formatSize(20 * 1024)).toBe('20 KB');
    });
  });

  describe('slash commands', () => {
    const attrs = 'data-commands="/stop=Stop the session,/status,/compact"';

    it('opens on a leading slash and filters by prefix', () => {
      const { composer, input } = mount(attrs);
      const menu = composer.querySelector(
        '.uk-composer__commands'
      ) as HTMLElement;
      type(input, '/');
      expect(menu.hidden).toBe(false);
      expect(menu.querySelectorAll('[role="option"]')).toHaveLength(3);
      type(input, '/st');
      const names = [...menu.querySelectorAll('.uk-composer__cmd-name')].map(
        n => n.textContent
      );
      expect(names).toEqual(['/stop', '/status']);
      type(input, '/zzz');
      expect(menu.hidden).toBe(true);
      type(input, 'hello /st');
      expect(menu.hidden).toBe(true);
    });

    it('moves with arrows and inserts on Enter without sending', () => {
      const { input, composer, sent } = mount(attrs);
      type(input, '/st');
      press(input, 'ArrowDown');
      const options = composer.querySelectorAll('[role="option"]');
      expect(options[1]?.getAttribute('aria-selected')).toBe('true');
      expect(input.getAttribute('aria-activedescendant')).toBe(options[1]?.id);
      press(input, 'ArrowDown');
      expect(options[0]?.getAttribute('aria-selected')).toBe('true');
      press(input, 'ArrowDown');
      const enter = press(input, 'Enter');
      expect(enter.defaultPrevented).toBe(true);
      expect(input.value).toBe('/status ');
      expect(sent).toHaveLength(0);
      expect(
        (composer.querySelector('.uk-composer__commands') as HTMLElement).hidden
      ).toBe(true);
    });

    it('closes on Escape and through the escape stack', () => {
      const { input, composer } = mount(attrs);
      const menu = composer.querySelector(
        '.uk-composer__commands'
      ) as HTMLElement;
      type(input, '/');
      press(input, 'Escape');
      expect(menu.hidden).toBe(true);
      expect(input.value).toBe('/');
      type(input, '/s');
      expect(menu.hidden).toBe(false);
      expect(handleEscape()).toBe(true);
      expect(menu.hidden).toBe(true);
    });

    it('inserts a command on mouse press', () => {
      const { input, composer } = mount(attrs);
      type(input, '/c');
      const option = composer.querySelector('[role="option"]') as HTMLElement;
      option.dispatchEvent(
        new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      );
      expect(input.value).toBe('/compact ');
    });
  });

  describe('hold mode', () => {
    it('wraps send in a hold button and ignores mod+Enter', () => {
      const { composer, input, sent } = mount('hold');
      const send = composer.querySelector(
        '.uk-composer__send'
      ) as HTMLButtonElement;
      expect(send.closest('uk-hold-button')).not.toBeNull();
      expect(send.textContent).toBe('Hold to send');
      type(input, 'deploy now');
      const combo = press(input, 'Enter', mod());
      expect(combo.defaultPrevented).toBe(true);
      expect(sent).toHaveLength(0);
      send.click();
      expect(sent).toHaveLength(0);
    });

    it('sends when the hold completes', () => {
      const { composer, input, sent } = mount('hold');
      type(input, 'deploy now');
      const send = composer.querySelector(
        '.uk-composer__send'
      ) as HTMLButtonElement;
      send.dispatchEvent(
        new MouseEvent('pointerdown', { bubbles: true, button: 0 })
      );
      vi.advanceTimersByTime(700);
      expect(sent).toEqual([{ text: 'deploy now', attachments: [] }]);
      expect(input.value).toBe('');
      expect(send.hasAttribute('data-done')).toBe(false);
    });

    it('returns to a plain button when hold is removed', () => {
      const { composer } = mount('hold');
      composer.removeAttribute('hold');
      const send = composer.querySelector(
        '.uk-composer__send'
      ) as HTMLButtonElement;
      expect(send.closest('uk-hold-button')).toBeNull();
      expect(send.querySelector('.uk-hold__ring')).toBeNull();
      expect(send.textContent).toBe('Send');
    });
  });
});

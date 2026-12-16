import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import { markCopied } from './button';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('two-step buttons', () => {
  it('arms on the first press and confirms on the second', () => {
    const button = render(
      '<button class="uk-btn uk-btn--danger" data-confirm="Press again to stop">Stop</button>'
    ) as HTMLButtonElement;
    const confirmed = vi.fn();
    button.addEventListener('uk-confirm', confirmed);
    button.click();
    expect(button.dataset.state).toBe('armed');
    expect(button.textContent).toBe('Press again to stop');
    expect(confirmed).not.toHaveBeenCalled();
    button.click();
    expect(confirmed).toHaveBeenCalledOnce();
    expect(button.dataset.state).toBeUndefined();
    expect(button.textContent).toBe('Stop');
  });

  it('disarms after a pause or on Esc', () => {
    const button = render(
      '<button class="uk-btn" data-confirm="Confirm">Delete</button>'
    ) as HTMLButtonElement;
    button.click();
    vi.advanceTimersByTime(4100);
    expect(button.dataset.state).toBeUndefined();
    button.click();
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    );
    expect(button.dataset.state).toBeUndefined();
    expect(button.textContent).toBe('Delete');
  });

  it('blocks the form submit until confirmed', () => {
    render(
      '<form><button class="uk-btn" data-confirm="Sure?">Delete</button></form>'
    );
    const form = document.querySelector('form') as HTMLFormElement;
    const submitted = vi.fn((e: Event) => e.preventDefault());
    form.addEventListener('submit', submitted);
    const button = form.querySelector('button') as HTMLButtonElement;
    button.click();
    expect(submitted).not.toHaveBeenCalled();
    button.click();
    expect(submitted).toHaveBeenCalledOnce();
  });
});

describe('copied state', () => {
  it('shows Copied with a check, then restores', () => {
    const button = render(
      '<button class="uk-btn"><span class="uk-btn__label">Copy branch</span></button>'
    ) as HTMLButtonElement;
    markCopied(button);
    expect(button.dataset.state).toBe('copied');
    expect(button.textContent).toBe('Copied');
    vi.advanceTimersByTime(1600);
    expect(button.dataset.state).toBeUndefined();
    expect(button.textContent).toBe('Copy branch');
  });

  it('copies data-copy text on click', async () => {
    document.execCommand = vi.fn().mockReturnValue(false);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const button = render(
      '<button class="uk-btn" data-copy="feat/billing-retry">Copy</button>'
    ) as HTMLButtonElement;
    button.click();
    expect(writeText).toHaveBeenCalledWith('feat/billing-retry');
    await vi.waitFor(() => expect(button.dataset.state).toBe('copied'));
  });

  const refuse = (): ReturnType<typeof vi.fn> => {
    const writeText = vi
      .fn()
      .mockRejectedValue(
        new DOMException('Document is not focused.', 'NotAllowedError')
      );
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    return writeText;
  };

  it('falls back to a selection copy when the clipboard API refuses', async () => {
    refuse();
    let copied = '';
    document.execCommand = vi.fn(() => {
      copied = (document.activeElement as HTMLTextAreaElement).value;
      return true;
    });
    const button = render(
      '<button class="uk-btn" data-copy="feat/billing-retry">Copy</button>'
    ) as HTMLButtonElement;
    button.focus();
    button.click();
    await vi.waitFor(() => expect(button.dataset.state).toBe('copied'));
    expect(document.execCommand).toHaveBeenCalledWith('copy');
    expect(copied).toBe('feat/billing-retry');
    expect(document.querySelector('textarea')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('falls back when there is no clipboard API at all', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    document.execCommand = vi.fn().mockReturnValue(true);
    const button = render(
      '<button class="uk-btn" data-copy="x">Copy</button>'
    ) as HTMLButtonElement;
    button.click();
    await vi.waitFor(() => expect(button.dataset.state).toBe('copied'));
  });

  it('says "Copy failed" when both ways fail, then recovers', async () => {
    refuse();
    document.execCommand = vi.fn(() => {
      throw new Error('blocked');
    });
    const button = render(
      '<button class="uk-btn" data-copy="x" data-failed-label="Couldn\'t copy">Copy</button>'
    ) as HTMLButtonElement;
    button.click();
    await vi.waitFor(() => expect(button.dataset.state).toBe('failed'));
    expect(button.textContent).toBe("Couldn't copy");
    vi.advanceTimersByTime(3000);
    expect(button.dataset.state).toBeUndefined();
    expect(button.textContent).toBe('Copy');
  });

  it('fails visibly when data-copy-from points at nothing', () => {
    const button = render(
      '<button class="uk-btn" data-copy-from="#missing">Copy</button>'
    ) as HTMLButtonElement;
    button.click();
    expect(button.dataset.state).toBe('failed');
    expect(button.textContent).toBe('Copy failed');
  });
});

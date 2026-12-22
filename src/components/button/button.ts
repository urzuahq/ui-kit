import { openLayer } from '../../core/layer';

export interface ConfirmDetail {
  button: HTMLElement;
}

const COPIED_MS = 1500;
const FAILED_MS = 3000;
const ARMED_MS = 4000;

const restore = new WeakMap<HTMLElement, () => void>();

function setLabel(button: HTMLElement, text: string): () => void {
  const label = button.querySelector<HTMLElement>(
    '.uk-btn__label, .uk-option__label'
  );
  const target = label ?? button;
  const before = label ? label.textContent : button.innerHTML;
  target.textContent = text;
  return () => {
    if (label) label.textContent = before;
    else button.innerHTML = before ?? '';
  };
}

/** Shows "Copied" (or `label`) with a check for a moment, then restores the button. */
export function markCopied(button: HTMLElement, label = 'Copied'): void {
  restore.get(button)?.();
  const undoLabel = setLabel(button, label);
  button.dataset.state = 'copied';
  const timer = setTimeout(done, COPIED_MS);
  function done(): void {
    clearTimeout(timer);
    undoLabel();
    if (button.dataset.state === 'copied') delete button.dataset.state;
    restore.delete(button);
  }
  restore.set(button, done);
}

/** Shows "Copy failed" (or `label`) in the error style for a few seconds. */
export function markCopyFailed(
  button: HTMLElement,
  label = 'Copy failed'
): void {
  restore.get(button)?.();
  const undoLabel = setLabel(button, label);
  button.dataset.state = 'failed';
  const timer = setTimeout(done, FAILED_MS);
  function done(): void {
    clearTimeout(timer);
    undoLabel();
    if (button.dataset.state === 'failed') delete button.dataset.state;
    restore.delete(button);
  }
  restore.set(button, done);
}

/** Copy through a selected, off-screen textarea: works without clipboard permission or focus. */
function copyWithSelection(text: string): boolean {
  const active = document.activeElement as HTMLElement | null;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.setAttribute('aria-hidden', 'true');
  area.style.cssText =
    'position:fixed;inset:0 auto auto 0;width:1px;height:1px;opacity:0;pointer-events:none';
  document.body.append(area);
  area.focus({ preventScroll: true });
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  active?.focus({ preventScroll: true });
  return ok;
}

/**
 * Copies `text`, falling back to a selection copy when the clipboard API is
 * missing or refuses (unfocused document, denied permission). Resolves false
 * only when both fail.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard) throw new Error('no clipboard');
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithSelection(text);
  }
}

/** Puts a two-step button in its armed state; the next press confirms. */
export function arm(button: HTMLElement, label: string): void {
  restore.get(button)?.();
  const undoLabel = setLabel(button, label);
  button.dataset.state = 'armed';
  const popEscape = openLayer(disarm);
  const timer = setTimeout(disarm, ARMED_MS);
  button.addEventListener('blur', disarm, { once: true });
  function disarm(): void {
    clearTimeout(timer);
    popEscape();
    button.removeEventListener('blur', disarm);
    undoLabel();
    if (button.dataset.state === 'armed') delete button.dataset.state;
    restore.delete(button);
  }
  restore.set(button, disarm);
}

/** Leaves the armed state without confirming; no-op when the button isn't armed. */
export function disarm(button: HTMLElement): void {
  if (button.dataset.state === 'armed') restore.get(button)?.();
}

function textToCopy(button: HTMLElement): string | null {
  const from = button.dataset.copyFrom;
  if (from) {
    const source = document.querySelector<HTMLElement>(from);
    if (!source) return null;
    return source instanceof HTMLInputElement ||
      source instanceof HTMLTextAreaElement
      ? source.value
      : (source.textContent ?? '');
  }
  return button.dataset.copy ?? null;
}

function onClick(event: MouseEvent): void {
  const target = event.target as Element | null;
  const confirmButton = target?.closest<HTMLElement>('[data-confirm]');
  // A hold button arms and confirms itself; a click must never confirm it.
  if (
    confirmButton &&
    !confirmButton.closest('uk-hold-button') &&
    !confirmButton.matches(':disabled')
  ) {
    if (confirmButton.dataset.state === 'armed') {
      restore.get(confirmButton)?.();
      confirmButton.dispatchEvent(
        new CustomEvent<ConfirmDetail>('uk-confirm', {
          bubbles: true,
          detail: { button: confirmButton },
        })
      );
    } else {
      event.preventDefault();
      event.stopImmediatePropagation();
      arm(confirmButton, confirmButton.dataset.confirm || 'Press again');
    }
    return;
  }
  const copyButton = target?.closest<HTMLElement>(
    '[data-copy], [data-copy-from]'
  );
  if (!copyButton) return;
  const text = textToCopy(copyButton);
  const failed = (): void =>
    markCopyFailed(copyButton, copyButton.dataset.failedLabel || 'Copy failed');
  if (text === null) {
    failed();
    return;
  }
  void copyText(text).then(ok => {
    if (ok) markCopied(copyButton, copyButton.dataset.copiedLabel || 'Copied');
    else failed();
  });
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', onClick, true);
}

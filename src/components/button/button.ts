import { openLayer } from '../../core/layer';

export interface ConfirmDetail {
  button: HTMLElement;
}

const COPIED_MS = 1500;
const ARMED_MS = 4000;

const restore = new WeakMap<HTMLElement, () => void>();

function setLabel(button: HTMLElement, text: string): () => void {
  const label = button.querySelector<HTMLElement>('.uk-btn__label');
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

function copyText(button: HTMLElement): string | null {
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
  if (confirmButton && !confirmButton.matches(':disabled')) {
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
  const text = copyText(copyButton);
  if (text === null || !navigator.clipboard) return;
  void navigator.clipboard.writeText(text).then(
    () => markCopied(copyButton, copyButton.dataset.copiedLabel || 'Copied'),
    () => undefined
  );
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', onClick, true);
}

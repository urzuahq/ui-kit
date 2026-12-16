import { define, el, nextId, whenParsed } from '../../core/dom';

export interface DialogCloseDetail {
  returnValue: string;
}

const SIZES = ['sm', 'md', 'lg'];

/**
 * `<uk-dialog id="x" [size="sm|md|lg"] [confirm-text="delete billing-worker"]>`
 * around a native `dialog.uk-dialog`. Open it with `open()` or any
 * `[data-dialog-open="x"]`; `[data-dialog-close]` buttons close it with their
 * `value`. With `confirm-text`, `[data-dialog-confirm]` stays disabled until
 * the typed text matches. Fires `uk-close` `{returnValue}`.
 */
export class UkDialog extends HTMLElement {
  private opener: HTMLElement | null = null;
  private input: HTMLInputElement | null = null;
  private confirmButton: HTMLButtonElement | null = null;

  get dialog(): HTMLDialogElement | null {
    return this.querySelector('dialog');
  }

  connectedCallback(): void {
    whenParsed(() => {
      const { dialog } = this;
      if (!dialog) return;
      const size = this.getAttribute('size');
      if (size && SIZES.includes(size))
        dialog.classList.add(`uk-dialog--${size}`);
      dialog.addEventListener('close', this.onClose);
      dialog.addEventListener('click', this.onClick);
      this.setupConfirm();
    });
  }

  disconnectedCallback(): void {
    this.dialog?.removeEventListener('close', this.onClose);
    this.dialog?.removeEventListener('click', this.onClick);
    this.input?.removeEventListener('input', this.syncConfirm);
  }

  get isOpen(): boolean {
    return !!this.dialog?.hasAttribute('open');
  }

  open(opener: HTMLElement | null = null): void {
    const { dialog } = this;
    if (!dialog || this.isOpen) return;
    this.opener =
      opener ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    dialog.returnValue = '';
    if (this.input) this.input.value = '';
    this.syncConfirm();
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    (this.input ?? dialog.querySelector<HTMLElement>('[autofocus]'))?.focus();
  }

  close(returnValue = ''): void {
    const { dialog } = this;
    if (!dialog || !this.isOpen) return;
    if (typeof dialog.close === 'function') {
      dialog.close(returnValue);
    } else {
      dialog.returnValue = returnValue;
      dialog.removeAttribute('open');
      dialog.dispatchEvent(new Event('close'));
    }
  }

  private setupConfirm(): void {
    const text = this.getAttribute('confirm-text');
    const { dialog } = this;
    if (!text || !dialog) return;
    this.confirmButton = dialog.querySelector('[data-dialog-confirm]');
    this.input = dialog.querySelector('[data-confirm-input]');
    if (!this.input) {
      const id = nextId('uk-confirm');
      this.input = el('input', {
        class: 'uk-dialog__confirm-input',
        id,
        type: 'text',
        autocomplete: 'off',
        spellcheck: 'false',
        'data-confirm-input': '',
      });
      const label = el(
        'label',
        { class: 'uk-dialog__confirm-label', for: id },
        'Type ',
        el('code', {}, text),
        ' to confirm'
      );
      (dialog.querySelector('.uk-dialog__body') ?? dialog).append(
        label,
        this.input
      );
    }
    this.input.addEventListener('input', this.syncConfirm);
    this.syncConfirm();
  }

  private syncConfirm = (): void => {
    const text = this.getAttribute('confirm-text');
    if (!text || !this.confirmButton || !this.input) return;
    const ok = this.input.value === text;
    this.confirmButton.disabled = !ok;
  };

  private onClick = (event: Event): void => {
    const target = event.target as HTMLElement;
    if (target === this.dialog) return this.close('dismiss');
    const button = target.closest<HTMLButtonElement>('[data-dialog-close]');
    if (button && !button.disabled) this.close(button.value);
  };

  private onClose = (): void => {
    const opener = this.opener;
    this.opener = null;
    if (opener?.isConnected) opener.focus();
    this.dispatchEvent(
      new CustomEvent<DialogCloseDetail>('uk-close', {
        detail: { returnValue: this.dialog?.returnValue ?? '' },
        bubbles: true,
      })
    );
  };
}

function onTriggerClick(event: Event): void {
  const trigger = (event.target as HTMLElement).closest<HTMLElement>(
    '[data-dialog-open]'
  );
  if (!trigger) return;
  const host = document.getElementById(trigger.dataset.dialogOpen ?? '');
  if (host?.localName === 'uk-dialog') {
    event.preventDefault();
    (host as UkDialog).open(trigger);
  }
}

if (typeof document !== 'undefined') {
  const root = document.documentElement;
  if (!root.hasAttribute('data-uk-dialogs')) {
    root.setAttribute('data-uk-dialogs', '');
    document.addEventListener('click', onTriggerClick);
  }
}

define('uk-dialog', UkDialog);

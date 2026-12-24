import { define, whenParsed } from '../../core/dom';
import { openLayer } from '../../core/layer';
import type { DialogCloseDetail } from '../dialog/dialog';

const PANEL = '(min-width: 768px)';

function triggersOf(id: string): HTMLElement[] {
  return [
    ...document.querySelectorAll<HTMLElement>('[data-sheet-open]'),
  ].filter(t => t.dataset.sheetOpen === id);
}

/**
 * `<uk-sheet id="x">` around a native `dialog.uk-sheet` with `__head`,
 * `__body` and `__foot`. Under 768px it is a modal bottom sheet that stays
 * above the on-screen keyboard; from 768px it is a non-modal side panel, in
 * its own column inside `.uk-sheet-layout`. Crossing 768px while open swaps
 * the two and keeps focus and typed text.
 *
 * `[data-sheet-open="x"]` opens it (and closes an open panel),
 * `[data-sheet-close]` buttons close it with their `value`. Opening one sheet
 * closes any other. Fires `uk-close` `{returnValue}`.
 */
export class UkSheet extends HTMLElement {
  private opener: HTMLElement | null = null;
  private release: (() => void) | null = null;
  private media: MediaQueryList | null = null;
  private bound: HTMLDialogElement | null = null;
  private swapping = false;

  get dialog(): HTMLDialogElement | null {
    return this.querySelector('dialog');
  }

  get isOpen(): boolean {
    return !!this.dialog?.hasAttribute('open');
  }

  /** True when the viewport is wide enough for the side panel. */
  get isPanel(): boolean {
    return !!this.media?.matches;
  }

  connectedCallback(): void {
    whenParsed(() => {
      const { dialog } = this;
      if (!this.isConnected || !dialog || this.bound) return;
      this.bound = dialog;
      this.media = matchMedia(PANEL);
      this.media.addEventListener('change', this.onShape);
      dialog.addEventListener('close', this.onClose);
      dialog.addEventListener('click', this.onClick);
      if (this.isOpen) this.onShape();
      this.syncTriggers();
    });
  }

  disconnectedCallback(): void {
    this.media?.removeEventListener('change', this.onShape);
    this.bound?.removeEventListener('close', this.onClose);
    this.bound?.removeEventListener('click', this.onClick);
    this.bound = null;
    this.settle();
  }

  open(opener: HTMLElement | null = null): void {
    if (!this.bound || this.isOpen) return;
    const active = document.activeElement;
    this.opener = opener ?? (active instanceof HTMLElement ? active : null);
    for (const other of document.querySelectorAll<UkSheet>('uk-sheet')) {
      if (other === this || !other.isOpen) continue;
      if (this.opener && other.contains(this.opener))
        this.opener = other.opener;
      other.opener = null;
      other.close();
    }
    this.bound.returnValue = '';
    this.present();
    this.syncTriggers();
  }

  close(returnValue = ''): void {
    if (this.isOpen) this.dialog?.close(returnValue);
  }

  private present(): void {
    const dialog = this.bound;
    if (!dialog) return;
    this.settle();
    if (this.isPanel) dialog.show();
    else dialog.showModal();
    this.release = openLayer(() => this.close('dismiss'));
    if (this.isPanel) return;
    window.visualViewport?.addEventListener('resize', this.fit);
    window.visualViewport?.addEventListener('scroll', this.fit);
    this.fit();
  }

  private settle(): void {
    this.release?.();
    this.release = null;
    window.visualViewport?.removeEventListener('resize', this.fit);
    window.visualViewport?.removeEventListener('scroll', this.fit);
    this.dialog?.style.removeProperty('--_keyboard');
    this.dialog?.style.removeProperty('--_visible');
  }

  /** iOS lays fixed elements out behind the keyboard; only the visual viewport shrinks. */
  private fit = (): void => {
    const view = window.visualViewport;
    const style = this.dialog?.style;
    if (!view || !style) return;
    // Pinch zoom also shrinks the visual viewport.
    if (view.scale > 1.01) return;
    const covered = window.innerHeight - view.height - view.offsetTop;
    style.setProperty('--_keyboard', `${Math.max(0, Math.round(covered))}px`);
    style.setProperty('--_visible', `${Math.round(view.height)}px`);
  };

  /** A dialog can't change between modal and non-modal while open, so it reopens. */
  private onShape = (): void => {
    const { dialog } = this;
    if (!dialog || !this.isOpen) return;
    const active = document.activeElement;
    const inside =
      active instanceof HTMLElement && dialog.contains(active) ? active : null;
    const outside =
      !inside && active instanceof HTMLElement && active !== document.body
        ? active
        : null;
    const { returnValue } = dialog;
    this.swapping = true;
    dialog.close();
    dialog.returnValue = returnValue;
    this.present();
    this.swapping = false;
    (inside ?? (this.isPanel ? outside : null))?.focus({ preventScroll: true });
  };

  private syncTriggers(): void {
    for (const trigger of triggersOf(this.id)) {
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-expanded', String(this.isOpen));
    }
  }

  private onClick = (event: MouseEvent): void => {
    const { dialog } = this;
    if (!dialog) return;
    if (event.target === dialog && !this.isPanel) {
      const box = dialog.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (y < box.top || y > box.bottom || x < box.left || x > box.right)
        this.close('dismiss');
      return;
    }
    const button = (event.target as Element).closest<HTMLButtonElement>(
      '[data-sheet-close]'
    );
    if (button && !button.disabled) this.close(button.value);
  };

  private onClose = (event: Event): void => {
    // `close` usually arrives late: after a shape change the dialog is open again.
    if (event.target !== this.dialog || this.swapping || this.isOpen) return;
    this.settle();
    this.syncTriggers();
    const { opener } = this;
    this.opener = null;
    // Safari doesn't focus a tapped button, so the browser has nothing to return to.
    if (opener?.isConnected && document.activeElement === document.body)
      opener.focus();
    this.dispatchEvent(
      new CustomEvent<DialogCloseDetail>('uk-close', {
        detail: { returnValue: this.dialog?.returnValue ?? '' },
        bubbles: true,
      })
    );
  };
}

function onTriggerClick(event: Event): void {
  const trigger = (event.target as Element).closest<HTMLElement>(
    '[data-sheet-open]'
  );
  const host = document.getElementById(trigger?.dataset.sheetOpen ?? '');
  if (!trigger || host?.localName !== 'uk-sheet') return;
  event.preventDefault();
  const sheet = host as UkSheet;
  if (sheet.isOpen) sheet.close('dismiss');
  else sheet.open(trigger);
}

if (typeof document !== 'undefined') {
  const root = document.documentElement;
  if (!root.hasAttribute('data-uk-sheets')) {
    root.setAttribute('data-uk-sheets', '');
    document.addEventListener('click', onTriggerClick);
  }
}

define('uk-sheet', UkSheet);

import { define, el } from '../../core/dom';
import { pushEscape } from '../../core/keys';

export interface UndoOptions {
  message: string | Node;
  /** Milliseconds before the action commits. Defaults to 2000. */
  duration?: number;
  onCommit?: () => void;
  onUndo?: () => void;
}

export interface UndoHandle {
  undo: () => void;
  commit: () => void;
}

/**
 * `<uk-undo-bar>`: holds an action for a short window. Esc or the Undo button
 * reverts it; otherwise it commits. Starting a new one commits the previous.
 */
export class UndoBar extends HTMLElement {
  private pending: UndoHandle | null = null;

  connectedCallback(): void {
    this.classList.add('uk-undo');
    this.setAttribute('role', 'status');
    if (!this.pending) this.hidden = true;
  }

  get active(): boolean {
    return this.pending !== null;
  }

  start(options: UndoOptions): UndoHandle {
    this.pending?.commit();
    const duration = options.duration ?? 2000;
    let settled = false;
    let popEscape: () => void = () => {};

    const finish = (): void => {
      settled = true;
      clearTimeout(timer);
      popEscape();
      if (this.pending === handle) {
        this.pending = null;
        this.hidden = true;
        this.replaceChildren();
      }
    };
    const handle: UndoHandle = {
      undo: () => {
        if (settled) return;
        finish();
        options.onUndo?.();
        this.dispatchEvent(new CustomEvent('uk-undo', { bubbles: true }));
      },
      commit: () => {
        if (settled) return;
        finish();
        options.onCommit?.();
      },
    };
    const timer = setTimeout(handle.commit, duration);
    popEscape = pushEscape(() => handle.undo());

    const button = el(
      'button',
      { class: 'uk-btn uk-btn--quiet', type: 'button' },
      'Undo ',
      el('kbd', { class: 'uk-kbd' }, 'Esc')
    );
    button.addEventListener('click', handle.undo);
    const progress = el('span', {
      class: 'uk-undo__progress',
      'aria-hidden': 'true',
    });
    progress.style.setProperty('--uk-undo-duration', `${duration}ms`);
    this.replaceChildren(
      el(
        'span',
        { class: 'uk-undo__message' },
        options.message,
        ' · Esc to undo'
      ),
      button,
      progress
    );
    this.hidden = false;
    this.pending = handle;
    return handle;
  }
}

define('uk-undo-bar', UndoBar);

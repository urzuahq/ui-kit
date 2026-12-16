import { define, el } from '../../core/dom';

export interface ToastAction {
  label: string;
  /** Shown as a key chip on the button, e.g. "Esc". */
  key?: string;
  onSelect: () => void;
}

export interface ToastLink {
  label: string;
  href: string;
  /** For example "_blank"; a new tab also gets rel="noopener". */
  target?: string;
}

export type ToastDismissReason =
  'timeout' | 'close' | 'action' | 'link' | 'api';

export interface ToastDismissDetail {
  reason: ToastDismissReason;
}

export type ToastPosition =
  | 'bottom-center'
  | 'bottom-start'
  | 'bottom-end'
  | 'top-center'
  | 'top-start'
  | 'top-end';

export interface ToastOptions {
  message: string;
  /** A leading word that names the outcome, e.g. "Sent", "Failed". */
  title?: string;
  tone?: 'info' | 'done' | 'error' | 'needs';
  action?: ToastAction;
  link?: ToastLink;
  /** Called once when the toast leaves; the toast also fires `uk-toast-dismiss`. */
  onDismiss?: (reason: ToastDismissReason) => void;
  /** Where a region created by `toast()` sits; an existing region keeps its own. */
  position?: ToastPosition;
  /** Milliseconds before it leaves; 0 keeps it until dismissed. */
  duration?: number;
}

export interface ToastHandle {
  element: HTMLElement;
  dismiss: (reason?: ToastDismissReason) => void;
}

const LEAVE_MS = 120;

/**
 * `<uk-toast-region position="top-end">`: a polite live region that stacks
 * toasts, bottom centre unless `position` says otherwise.
 * Timers pause while the pointer or focus is inside a toast.
 */
export class ToastRegion extends HTMLElement {
  connectedCallback(): void {
    this.classList.add('uk-toast-region');
    this.setAttribute('role', 'region');
    this.setAttribute(
      'aria-label',
      this.getAttribute('label') ?? 'Notifications'
    );
  }

  show(options: ToastOptions): ToastHandle {
    const {
      message,
      title,
      tone = 'info',
      action,
      link,
      onDismiss,
      duration = 4000,
    } = options;
    const toast = el('div', {
      class: 'uk-toast',
      'data-tone': tone,
      role: tone === 'error' ? 'alert' : 'status',
    });
    const text = el('div', { class: 'uk-toast__message' });
    if (title) {
      text.append(el('span', { class: 'uk-toast__tone' }, title), ' · ');
    }
    text.append(message);
    toast.append(text);

    let timer: ReturnType<typeof setTimeout> | null = null;
    let remaining = duration;
    let startedAt = 0;
    let gone = false;

    const dismiss = (reason: ToastDismissReason = 'api'): void => {
      if (gone) return;
      gone = true;
      if (timer) clearTimeout(timer);
      toast.dataset.leaving = '';
      onDismiss?.(reason);
      toast.dispatchEvent(
        new CustomEvent<ToastDismissDetail>('uk-toast-dismiss', {
          bubbles: true,
          detail: { reason },
        })
      );
      setTimeout(() => toast.remove(), LEAVE_MS);
    };

    const actions = el('div', { class: 'uk-toast__actions' });
    if (action) {
      const button = el(
        'button',
        { class: 'uk-btn uk-btn--quiet', type: 'button' },
        action.label
      );
      if (action.key) {
        button.append(el('kbd', { class: 'uk-kbd' }, action.key));
      }
      button.addEventListener('click', () => {
        action.onSelect();
        dismiss('action');
      });
      actions.append(button);
    }
    if (link) {
      const anchor = el(
        'a',
        { class: 'uk-btn uk-btn--quiet uk-toast__link', href: link.href },
        link.label
      );
      if (link.target) {
        anchor.target = link.target;
        if (link.target === '_blank') anchor.rel = 'noopener';
      }
      anchor.addEventListener('click', () => dismiss('link'));
      actions.append(anchor);
    }
    const close = el(
      'button',
      {
        class: 'uk-btn uk-btn--quiet',
        type: 'button',
        'aria-label': 'Dismiss',
      },
      '✕'
    );
    close.addEventListener('click', () => dismiss('close'));
    actions.append(close);
    toast.append(actions);

    if (duration > 0) {
      const progress = el('div', { class: 'uk-toast__progress' });
      toast.style.setProperty('--uk-toast-duration', `${duration}ms`);
      toast.append(progress);
      const start = (): void => {
        startedAt = Date.now();
        timer = setTimeout(() => dismiss('timeout'), remaining);
        progress.style.animationPlayState = 'running';
      };
      const pause = (): void => {
        if (!timer) return;
        clearTimeout(timer);
        timer = null;
        remaining -= Date.now() - startedAt;
        progress.style.animationPlayState = 'paused';
      };
      toast.addEventListener('pointerenter', pause);
      toast.addEventListener('pointerleave', start);
      toast.addEventListener('focusin', pause);
      toast.addEventListener('focusout', start);
      start();
    }

    this.append(toast);
    return { element: toast, dismiss };
  }
}

define('uk-toast-region', ToastRegion);

/** Shows a toast in the page's region, creating one on `<body>` if needed. */
export function toast(options: ToastOptions): ToastHandle {
  let region = document.querySelector<ToastRegion>(
    'uk-toast-region:not([data-inline])'
  );
  if (!region) {
    region = document.createElement('uk-toast-region') as ToastRegion;
    if (options.position) region.setAttribute('position', options.position);
    document.body.append(region);
  }
  return region.show(options);
}

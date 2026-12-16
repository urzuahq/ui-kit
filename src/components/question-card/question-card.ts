import '../undo-bar/undo-bar';

import { define, el, isTyping, whenParsed } from '../../core/dom';
import { digitOf, handleEscape } from '../../core/keys';
import {
  optionLabel,
  optionsIn,
  optionValue,
  pickedOptions,
  pickOption,
  prepareOptions,
  resetOptions,
} from '../../core/options';
import type { HoldButton } from '../hold-button/hold-button';
import type { UndoBar } from '../undo-bar/undo-bar';

export interface AnswerDetail {
  values: string[];
  labels: string[];
}

/**
 * `<uk-question-card class="uk-qcard" [multiple]>` around `.uk-option` buttons.
 * 1–9 pick (single-select sends at once), Enter sends a multi-select, and the
 * answer waits out a 2s undo window before `uk-answer` fires. An option or
 * Send button inside `<uk-hold-button>` only acts on a full hold.
 */
export class QuestionCard extends HTMLElement {
  private undo: UndoBar | null = null;
  private sent = el('p', { class: 'uk-qcard__sent', hidden: '' });
  private observer: MutationObserver | null = null;

  connectedCallback(): void {
    this.classList.add('uk-qcard');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    if (!this.getAttribute('role')) this.setAttribute('role', 'group');
    whenParsed(() => prepareOptions(this));
    // Options can stream in after the card appears.
    this.observer ??= new MutationObserver(() => prepareOptions(this));
    this.observer.observe(this, { childList: true, subtree: true });
    if (!this.contains(this.sent)) this.append(this.sent);
    this.undo = this.querySelector('uk-undo-bar');
    if (!this.undo) {
      this.undo = el('uk-undo-bar' as 'div') as unknown as UndoBar;
      this.append(this.undo);
    }
    this.addEventListener('click', this.onClick);
    this.addEventListener('keydown', this.onKeyDown);
    this.addEventListener('uk-hold', this.onHold);
  }

  disconnectedCallback(): void {
    this.observer?.disconnect();
    this.removeEventListener('click', this.onClick);
    this.removeEventListener('keydown', this.onKeyDown);
    this.removeEventListener('uk-hold', this.onHold);
  }

  get multiple(): boolean {
    return this.hasAttribute('multiple');
  }

  /** Picks option `index` (0-based); single-select sends immediately. */
  pick(index: number, held = false): void {
    if (this.hasAttribute('data-answered')) return;
    if (!held && optionsIn(this)[index]?.closest('uk-hold-button')) return;
    const option = pickOption(this, index, this.multiple);
    if (option && !this.multiple) this.submit();
  }

  submit(held = false): void {
    const send = this.querySelector('[data-action="send"]');
    if (!held && send?.closest('uk-hold-button')) return;
    const picked = pickedOptions(this);
    if (!picked.length || this.hasAttribute('data-answered')) return;
    const detail: AnswerDetail = {
      values: picked.map(optionValue),
      labels: picked.map(optionLabel),
    };
    this.dataset.answered = '';
    this.undo?.start({
      message: el(
        'span',
        {},
        el('strong', {}, 'Answer sent'),
        ` · ${detail.labels.join(', ')}`
      ),
      onUndo: () => {
        delete this.dataset.answered;
        resetOptions(this);
        this.focus();
      },
      onCommit: () => {
        this.dataset.sent = '';
        this.sent.hidden = false;
        this.sent.textContent = `Answer sent · ${detail.labels.join(', ')}`;
        this.dispatchEvent(
          new CustomEvent<AnswerDetail>('uk-answer', { bubbles: true, detail })
        );
      },
    });
  }

  private onClick = (event: Event): void => {
    const target = event.target as Element;
    const option = target.closest<HTMLElement>('.uk-option');
    if (option) {
      this.pick(optionsIn(this).indexOf(option));
      return;
    }
    if (target.closest('[data-action="send"]')) this.submit();
  };

  private onHold = (event: Event): void => {
    const hold = event.target as Element;
    const option = hold.querySelector<HTMLElement>('.uk-option');
    if (option && this.multiple) {
      pickOption(this, optionsIn(this).indexOf(option), true);
      (hold as Partial<HoldButton>).reset?.();
    } else if (option) {
      this.pick(optionsIn(this).indexOf(option), true);
    } else if (hold.querySelector('[data-action="send"]')) {
      this.submit(true);
    }
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    if (event.key === 'Escape') {
      if (handleEscape()) event.preventDefault();
      return;
    }
    if (isTyping(event)) return;
    const digit = digitOf(event);
    if (digit) {
      event.preventDefault();
      this.pick(digit - 1);
      return;
    }
    if (event.key === 'Enter' && this.multiple && event.target === this) {
      event.preventDefault();
      this.submit();
    }
  };
}

define('uk-question-card', QuestionCard);

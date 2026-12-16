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
import type { UndoBar } from '../undo-bar/undo-bar';

export interface AnswerDetail {
  values: string[];
  labels: string[];
}

/**
 * `<uk-question-card class="uk-qcard" [multiple]>` around `.uk-option` buttons.
 * 1–9 pick (single-select sends at once), Enter sends a multi-select, and the
 * answer waits out a 2s undo window before `uk-answer` fires.
 */
export class QuestionCard extends HTMLElement {
  private undo: UndoBar | null = null;
  private sent = el('p', { class: 'uk-qcard__sent', hidden: '' });

  connectedCallback(): void {
    this.classList.add('uk-qcard');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    if (!this.getAttribute('role')) this.setAttribute('role', 'group');
    whenParsed(() => {
      prepareOptions(this);
      const list = this.querySelector('.uk-options');
      list?.setAttribute('aria-multiselectable', String(this.multiple));
    });
    if (!this.contains(this.sent)) this.append(this.sent);
    this.undo = this.querySelector('uk-undo-bar');
    if (!this.undo) {
      this.undo = el('uk-undo-bar' as 'div') as unknown as UndoBar;
      this.append(this.undo);
    }
    this.addEventListener('click', this.onClick);
    this.addEventListener('keydown', this.onKeyDown);
  }

  disconnectedCallback(): void {
    this.removeEventListener('click', this.onClick);
    this.removeEventListener('keydown', this.onKeyDown);
  }

  get multiple(): boolean {
    return this.hasAttribute('multiple');
  }

  /** Picks option `index` (0-based); single-select sends immediately. */
  pick(index: number): void {
    if (this.hasAttribute('data-answered')) return;
    const option = pickOption(this, index, this.multiple);
    if (option && !this.multiple) this.submit();
  }

  submit(): void {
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

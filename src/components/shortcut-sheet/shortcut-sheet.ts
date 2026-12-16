import { define, el } from '../../core/dom';
import { type Binding, comboLabel, KEYMAP } from '../../core/keys';

const EXTRA_LABELS: Record<string, string[]> = {
  'jump-row': ['mod+1', '…', 'mod+9'],
  pick: ['1', '…', '9'],
  remove: ['backspace', 'backspace'],
};

/** Renders the keymap as grouped rows of key chips. */
export function renderKeymap(
  bindings: readonly Binding[] = KEYMAP
): HTMLElement {
  const root = el('div', { class: 'uk-keymap' });
  const groups = new Map<string, Binding[]>();
  for (const b of bindings)
    groups.set(b.group, [...(groups.get(b.group) ?? []), b]);
  for (const [group, items] of groups) {
    const section = el(
      'div',
      { class: 'uk-keymap__group' },
      el('h4', {}, group)
    );
    for (const b of items) {
      const combos = EXTRA_LABELS[b.id] ?? b.combos;
      const keys = el('span', { class: 'uk-keymap__keys' });
      for (const combo of combos) {
        keys.append(
          combo === '…'
            ? el('span', {}, '…')
            : el('kbd', { class: 'uk-kbd' }, comboLabel(combo))
        );
      }
      section.append(
        el(
          'div',
          { class: 'uk-keymap__row', 'data-binding': b.id },
          el('span', {}, b.label),
          keys
        )
      );
    }
    root.append(section);
  }
  return root;
}

/**
 * `<uk-shortcut-sheet>`: a modal keyboard map. Opens on any `uk-shortcuts`
 * event (a session list sends one on ⌘/), or call `open()`.
 */
export class ShortcutSheet extends HTMLElement {
  private dialog = el('dialog', {
    class: 'uk-sheet',
    'aria-label': 'Keyboard shortcuts',
  });

  connectedCallback(): void {
    if (!this.contains(this.dialog)) {
      const close = el(
        'button',
        {
          class: 'uk-btn uk-btn--quiet',
          type: 'button',
          'aria-label': 'Close',
        },
        'Close ',
        el('kbd', { class: 'uk-kbd' }, 'Esc')
      );
      close.addEventListener('click', () => this.close());
      this.dialog.append(
        el(
          'div',
          { class: 'uk-sheet__head' },
          el('span', {}, 'Keyboard shortcuts'),
          close
        ),
        renderKeymap()
      );
      this.append(this.dialog);
    }
    document.addEventListener('uk-shortcuts', this.open);
  }

  disconnectedCallback(): void {
    document.removeEventListener('uk-shortcuts', this.open);
  }

  open = (): void => {
    if (typeof this.dialog.showModal === 'function') this.dialog.showModal();
    else this.dialog.setAttribute('open', '');
  };

  close(): void {
    if (typeof this.dialog.close === 'function') this.dialog.close();
    else this.dialog.removeAttribute('open');
  }
}

define('uk-shortcut-sheet', ShortcutSheet);

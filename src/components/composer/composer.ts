import '../hold-button/hold-button';

import { define, el, nextId } from '../../core/dom';
import { comboLabel, matches, pushEscape } from '../../core/keys';

export interface Attachment {
  name: string;
  /** Bytes. */
  size: number;
}

export interface SendDetail {
  text: string;
  attachments: Attachment[];
}

interface Command {
  name: string;
  hint: string;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${Math.max(0, Math.round(bytes))} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}

function parseCommands(raw: string | null): Command[] {
  return (raw ?? '')
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => {
      const [name = '', ...rest] = part.split('=');
      return {
        name: name.trim().startsWith('/') ? name.trim() : `/${name.trim()}`,
        hint: rest.join('=').trim(),
      };
    });
}

/**
 * `<uk-composer maxlength="4000" data-commands="/stop=Stop the session,/compact">`
 * Reply box: Enter adds a line, mod+Enter sends. `hold` turns Send into
 * hold-to-send for risky replies. `sending` shows a disabled "Sending…".
 * Fires `uk-send` with `{ text, attachments }` and clears; cancel the event
 * to keep the draft.
 */
export class Composer extends HTMLElement {
  static observedAttributes = ['hold', 'sending', 'maxlength'];

  private files: Attachment[] = [];
  private input!: HTMLTextAreaElement;
  private list!: HTMLElement;
  private sendBtn!: HTMLButtonElement;
  private label!: HTMLElement;
  private hint!: HTMLElement;
  private count!: HTMLElement;
  private menu = el('ul', {
    class: 'uk-composer__commands',
    role: 'listbox',
    'aria-label': 'Commands',
    hidden: '',
    id: nextId('uk-composer-cmds'),
  });
  private live = el('div', {
    class: 'uk-sr-only',
    role: 'status',
    'aria-live': 'polite',
  });
  private matchesNow: Command[] = [];
  private active = 0;
  private popEscape: (() => void) | null = null;
  private ready = false;

  connectedCallback(): void {
    this.classList.add('uk-composer');
    this.build();
    this.input.addEventListener('input', this.onInput);
    this.input.addEventListener('keydown', this.onKeyDown);
    this.input.addEventListener('blur', this.closeMenu);
    this.list.addEventListener('click', this.onListClick);
    this.menu.addEventListener('mousedown', this.onMenuDown);
    this.addEventListener('uk-hold', this.onHold);
    this.sendBtn.addEventListener('click', this.onSendClick);
    this.ready = true;
    this.sync();
    if (this.input.value.startsWith('/')) this.updateMenu();
  }

  disconnectedCallback(): void {
    this.input.removeEventListener('input', this.onInput);
    this.input.removeEventListener('keydown', this.onKeyDown);
    this.input.removeEventListener('blur', this.closeMenu);
    this.list.removeEventListener('click', this.onListClick);
    this.menu.removeEventListener('mousedown', this.onMenuDown);
    this.removeEventListener('uk-hold', this.onHold);
    this.sendBtn.removeEventListener('click', this.onSendClick);
    this.closeMenu();
    this.ready = false;
  }

  attributeChangedCallback(): void {
    if (this.ready) this.sync();
  }

  get value(): string {
    return this.input.value;
  }

  set value(text: string) {
    this.input.value = text;
    this.sync();
  }

  get attachments(): Attachment[] {
    return [...this.files];
  }

  get sending(): boolean {
    return this.hasAttribute('sending');
  }

  set sending(on: boolean) {
    this.toggleAttribute('sending', on);
  }

  override focus(options?: FocusOptions): void {
    this.input.focus(options);
  }

  addAttachment(file: Attachment): void {
    this.files.push({ name: file.name, size: file.size });
    this.renderAttachments();
    this.say(`Attached ${file.name}`);
    this.sync();
  }

  send(): void {
    if (!this.canSend) return;
    const detail: SendDetail = {
      text: this.input.value.trim(),
      attachments: this.attachments,
    };
    const sent = this.dispatchEvent(
      new CustomEvent<SendDetail>('uk-send', {
        bubbles: true,
        cancelable: true,
        detail,
      })
    );
    this.holdButton?.reset();
    if (!sent) return;
    this.input.value = '';
    this.files = [];
    this.renderAttachments();
    this.closeMenu();
    this.sync();
  }

  private get hold(): boolean {
    return this.hasAttribute('hold');
  }

  private get holdButton(): (HTMLElement & { reset(): void }) | null {
    return this.sendBtn.closest('uk-hold-button');
  }

  private get canSend(): boolean {
    return (
      !this.sending && (this.input.value.trim() !== '' || this.files.length > 0)
    );
  }

  private build(): void {
    let input = this.querySelector<HTMLTextAreaElement>('.uk-composer__input');
    if (!input) {
      input = el('textarea', {
        class: 'uk-composer__input',
        rows: '1',
        placeholder: 'Reply to the agent',
        'aria-label': 'Reply',
      });
      this.append(input);
    }
    this.input = input;
    if (!input.hasAttribute('aria-label') && !input.id) {
      input.setAttribute('aria-label', 'Reply');
    }
    input.setAttribute('aria-controls', this.menu.id);
    input.setAttribute('aria-autocomplete', 'list');

    let list = this.querySelector<HTMLElement>('.uk-composer__attachments');
    if (!list) {
      list = el('ul', {
        class: 'uk-composer__attachments',
        'aria-label': 'Attachments',
      });
      this.insertBefore(list, input);
    }
    this.list = list;
    for (const chip of this.files.length === 0
      ? list.querySelectorAll<HTMLElement>('.uk-composer__file')
      : []) {
      this.files.push({
        name: chip.querySelector('.uk-composer__name')?.textContent ?? '',
        size: Number(chip.dataset.size) || 0,
      });
    }

    let bar = this.querySelector<HTMLElement>('.uk-composer__bar');
    if (!bar) {
      bar = el(
        'div',
        { class: 'uk-composer__bar' },
        el('span', { class: 'uk-composer__hint' }),
        el('span', { class: 'uk-composer__count' }),
        el(
          'button',
          { class: 'uk-btn uk-btn--primary uk-composer__send', type: 'button' },
          el('span', { class: 'uk-composer__send-label' })
        )
      );
      this.append(bar);
    }
    this.hint =
      bar.querySelector<HTMLElement>('.uk-composer__hint') ??
      bar.appendChild(el('span', { class: 'uk-composer__hint' }));
    this.count =
      bar.querySelector<HTMLElement>('.uk-composer__count') ??
      bar.appendChild(el('span', { class: 'uk-composer__count' }));
    this.sendBtn = bar.querySelector<HTMLButtonElement>(
      '.uk-composer__send'
    ) as HTMLButtonElement;
    let label = this.sendBtn.querySelector<HTMLElement>(
      '.uk-composer__send-label'
    );
    if (!label) {
      for (const node of [...this.sendBtn.childNodes]) {
        if (node.nodeType === Node.TEXT_NODE) node.remove();
      }
      label = this.sendBtn.appendChild(
        el('span', { class: 'uk-composer__send-label' })
      );
    }
    this.label = label;
    this.append(this.menu, this.live);
    this.renderAttachments();
  }

  private sync(): void {
    const hold = this.hold;
    const wrapper = this.holdButton;
    if (hold && !wrapper) {
      const holder = document.createElement('uk-hold-button');
      const parent = this.sendBtn.parentNode as Node;
      const next = this.sendBtn.nextSibling;
      holder.append(this.sendBtn);
      parent.insertBefore(holder, next);
    } else if (!hold && wrapper) {
      const btn = this.sendBtn;
      wrapper.replaceWith(btn);
      btn.classList.remove('uk-hold');
      btn.removeAttribute('aria-describedby');
      btn.removeAttribute('data-done');
      btn.querySelector('.uk-hold__ring')?.remove();
    }
    const sending = this.sending;
    this.label.textContent = sending
      ? 'Sending…'
      : hold
        ? 'Hold to send'
        : 'Send';
    this.sendBtn.disabled = !this.canSend;
    this.dataset.sending = String(sending);
    this.input.readOnly = sending;
    this.input.toggleAttribute('aria-busy', sending);
    this.hint.textContent = hold
      ? 'Hold the button to send'
      : `${comboLabel('mod+enter')} to send · Enter for a new line`;

    const max = Number(this.getAttribute('maxlength'));
    if (max > 0) {
      this.input.maxLength = max;
      const used = this.input.value.length;
      const near = used >= max * 0.9;
      this.count.hidden = false;
      this.count.dataset.level = near ? 'high' : 'ok';
      this.count.textContent = `${used} / ${max}${near ? ' · near limit' : ''}`;
    } else {
      this.input.removeAttribute('maxlength');
      this.count.hidden = true;
      this.count.textContent = '';
    }
    this.autosize();
  }

  private autosize(): void {
    const input = this.input;
    input.style.height = 'auto';
    if (input.scrollHeight > 0) input.style.height = `${input.scrollHeight}px`;
  }

  private say(text: string): void {
    this.live.textContent = text;
  }

  private renderAttachments(): void {
    this.list.hidden = this.files.length === 0;
    this.list.replaceChildren(
      ...this.files.map((file, i) =>
        el(
          'li',
          { class: 'uk-composer__file', 'data-index': String(i) },
          el('span', {
            class: 'uk-icon uk-icon--sm',
            'data-icon': 'attach',
            'aria-hidden': 'true',
          }),
          el('span', { class: 'uk-composer__name' }, file.name),
          el('span', { class: 'uk-composer__size' }, formatSize(file.size)),
          el(
            'button',
            {
              class: 'uk-composer__remove',
              type: 'button',
              'aria-label': `Remove ${file.name}`,
            },
            el('span', {
              class: 'uk-icon uk-icon--sm',
              'data-icon': 'x',
              'aria-hidden': 'true',
            })
          )
        )
      )
    );
  }

  private onListClick = (event: Event): void => {
    const button = (event.target as HTMLElement).closest<HTMLElement>(
      '.uk-composer__remove'
    );
    const item = button?.closest<HTMLElement>('.uk-composer__file');
    if (!item) return;
    const [removed] = this.files.splice(Number(item.dataset.index), 1);
    this.renderAttachments();
    if (removed) this.say(`Removed ${removed.name}`);
    this.sync();
    this.input.focus();
  };

  private onSendClick = (): void => {
    if (!this.hold) this.send();
  };

  private onHold = (): void => {
    this.send();
  };

  private onInput = (): void => {
    this.sync();
    this.updateMenu();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.isComposing) return;
    if (!this.menu.hidden) {
      const n = this.matchesNow.length;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.setActive((this.active + step + n) % n);
        return;
      }
      if (
        (event.key === 'Enter' || event.key === 'Tab') &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        this.choose(this.active);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.closeMenu();
        return;
      }
    }
    if (matches(event, 'mod+enter')) {
      event.preventDefault();
      if (!this.hold) this.send();
    }
  };

  private updateMenu(): void {
    const value = this.input.value;
    const commands = parseCommands(this.getAttribute('data-commands'));
    if (!value.startsWith('/') || /\s/.test(value) || commands.length === 0) {
      this.closeMenu();
      return;
    }
    const typed = value.toLowerCase();
    this.matchesNow = commands.filter(c =>
      c.name.toLowerCase().startsWith(typed)
    );
    if (this.matchesNow.length === 0) {
      this.closeMenu();
      return;
    }
    const wasOpen = !this.menu.hidden;
    this.menu.replaceChildren(
      ...this.matchesNow.map((c, i) =>
        el(
          'li',
          {
            class: 'uk-composer__command',
            role: 'option',
            id: `${this.menu.id}-${i}`,
            'data-index': String(i),
          },
          el('span', { class: 'uk-composer__cmd-name' }, c.name),
          el('span', { class: 'uk-composer__cmd-hint' }, c.hint)
        )
      )
    );
    this.menu.hidden = false;
    this.setActive(0);
    if (!wasOpen) {
      this.popEscape = pushEscape(() => {
        if (this.menu.hidden) return false;
        this.closeMenu();
        return true;
      });
      this.say(
        `${this.matchesNow.length} commands. Up and down to choose, Enter to insert.`
      );
    }
  }

  private setActive(index: number): void {
    this.active = index;
    this.menu.querySelectorAll('[role="option"]').forEach((node, i) => {
      node.setAttribute('aria-selected', String(i === index));
    });
    this.input.setAttribute(
      'aria-activedescendant',
      `${this.menu.id}-${index}`
    );
  }

  private choose(index: number): void {
    const command = this.matchesNow[index];
    if (!command) return;
    this.input.value = `${command.name} `;
    this.closeMenu();
    this.sync();
    this.input.focus();
  }

  private onMenuDown = (event: Event): void => {
    event.preventDefault();
    const item = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-index]'
    );
    if (item) this.choose(Number(item.dataset.index));
  };

  private closeMenu = (): void => {
    this.menu.hidden = true;
    this.menu.replaceChildren();
    this.matchesNow = [];
    this.input?.removeAttribute('aria-activedescendant');
    this.popEscape?.();
    this.popEscape = null;
  };
}

define('uk-composer', Composer);

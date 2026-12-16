import { define, el, isTyping } from '../../core/dom';

const BOTTOM_SLACK = 24;
const ANNOUNCE_MS = 1200;

/**
 * `<uk-transcript><div class="uk-transcript">…turns…</div></uk-transcript>`
 * Follows the tail while the reader is at the bottom; scrolled up, new turns
 * add to a "Jump to latest" count instead. `addTurns(node)` batches the
 * announcement ("3 new messages") so streaming never chatters. `j`/`k` move
 * between turns and `e` expands or collapses the focused tool call.
 */
export class Transcript extends HTMLElement {
  private jump = el('button', {
    class: 'uk-btn uk-transcript__jump',
    type: 'button',
    hidden: '',
  });
  private live = el('div', {
    class: 'uk-sr-only',
    role: 'status',
    'aria-live': 'polite',
  });
  private unseen = 0;
  private pending = 0;
  private announceTimer: ReturnType<typeof setTimeout> | null = null;

  connectedCallback(): void {
    const scroller = this.scroller;
    if (!scroller.hasAttribute('tabindex')) scroller.tabIndex = 0;
    if (!scroller.hasAttribute('role')) scroller.setAttribute('role', 'region');
    if (
      !scroller.hasAttribute('aria-label') &&
      !scroller.hasAttribute('aria-labelledby')
    ) {
      scroller.setAttribute('aria-label', 'Transcript');
    }
    for (const turn of this.turns) turn.tabIndex = -1;
    if (!this.contains(this.jump)) this.append(this.jump, this.live);
    this.addEventListener('keydown', this.onKeyDown);
    scroller.addEventListener('scroll', this.onScroll);
    this.jump.addEventListener('click', this.toTail);
    this.toTail();
  }

  disconnectedCallback(): void {
    this.removeEventListener('keydown', this.onKeyDown);
    this.scroller.removeEventListener('scroll', this.onScroll);
    this.jump.removeEventListener('click', this.toTail);
    if (this.announceTimer) clearTimeout(this.announceTimer);
    this.announceTimer = null;
  }

  get scroller(): HTMLElement {
    return this.querySelector<HTMLElement>('.uk-transcript') ?? this;
  }

  get turns(): HTMLElement[] {
    return [...this.scroller.querySelectorAll<HTMLElement>('.uk-turn')];
  }

  /** Turns added while the reader was scrolled away from the tail. */
  get newCount(): number {
    return this.unseen;
  }

  get atTail(): boolean {
    const s = this.scroller;
    return s.scrollHeight - s.scrollTop - s.clientHeight <= BOTTOM_SLACK;
  }

  addTurns(...nodes: Node[]): void {
    const follow = this.atTail;
    this.scroller.append(...nodes);
    for (const node of nodes) {
      if (node instanceof HTMLElement && node.classList.contains('uk-turn')) {
        node.tabIndex = -1;
      }
    }
    this.pending += nodes.length;
    if (follow) {
      this.toTail();
    } else {
      this.unseen += nodes.length;
      this.renderJump();
    }
    this.scheduleAnnounce();
  }

  private toTail = (): void => {
    const s = this.scroller;
    s.scrollTop = s.scrollHeight;
    this.unseen = 0;
    this.renderJump();
  };

  private renderJump(): void {
    this.jump.hidden = this.unseen === 0;
    this.jump.textContent =
      this.unseen > 0 ? `Jump to latest · ${this.unseen} new` : '';
  }

  private scheduleAnnounce(): void {
    if (this.announceTimer) return;
    this.announceTimer = setTimeout(() => {
      this.announceTimer = null;
      const n = this.pending;
      this.pending = 0;
      this.live.textContent = n === 1 ? '1 new message' : `${n} new messages`;
    }, ANNOUNCE_MS);
  }

  private onScroll = (): void => {
    if (this.unseen > 0 && this.atTail) {
      this.unseen = 0;
      this.renderJump();
    }
  };

  private currentTurn(): HTMLElement | null {
    const active = document.activeElement;
    return active instanceof HTMLElement && this.contains(active)
      ? active.closest<HTMLElement>('.uk-turn')
      : null;
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (isTyping(event)) return;
    if (event.key === 'j' || event.key === 'k') {
      const turns = this.turns;
      if (turns.length === 0) return;
      const at = this.currentTurn();
      const i = at ? turns.indexOf(at) : -1;
      const next =
        event.key === 'j'
          ? turns[Math.min(i + 1, turns.length - 1)]
          : turns[i < 0 ? turns.length - 1 : Math.max(i - 1, 0)];
      event.preventDefault();
      next?.focus();
      next?.scrollIntoView?.({ block: 'nearest' });
    } else if (event.key === 'e') {
      const active = document.activeElement as HTMLElement | null;
      const tool =
        active?.closest<HTMLDetailsElement>('details.uk-tool') ??
        this.currentTurn()?.querySelector<HTMLDetailsElement>(
          'details.uk-tool'
        );
      if (!tool) return;
      event.preventDefault();
      tool.open = !tool.open;
    }
  };
}

define('uk-transcript', Transcript);

import { define, nextId, whenParsed } from '../../core/dom';
import { openLayer } from '../../core/layer';
import { place } from '../../core/position';

/**
 * `<uk-popover>` holds a `[popovertarget]` trigger and a `.uk-popover[popover]`
 * panel. The native popover API does light dismiss and focus return; where it
 * is missing the panel toggles with `hidden`, outside clicks and Esc.
 */
export class Popover extends HTMLElement {
  private release: (() => void) | null = null;
  private trigger: HTMLElement | null = null;
  private panel: HTMLElement | null = null;
  private fallbackOpen = false;

  connectedCallback(): void {
    whenParsed(() => {
      this.trigger = this.querySelector<HTMLElement>('[popovertarget]');
      this.panel = this.querySelector<HTMLElement>('[popover]');
      const { trigger, panel } = this;
      if (!trigger || !panel) return;
      if (!panel.id) panel.id = nextId('uk-popover');
      trigger.setAttribute('popovertarget', panel.id);
      trigger.setAttribute('aria-expanded', 'false');
      trigger.setAttribute('aria-controls', panel.id);
      if (this.native) {
        panel.addEventListener('toggle', this.onToggle);
      } else {
        panel.hidden = true;
        trigger.addEventListener('click', this.onTriggerClick);
      }
    });
  }

  disconnectedCallback(): void {
    this.panel?.removeEventListener('toggle', this.onToggle);
    this.trigger?.removeEventListener('click', this.onTriggerClick);
    this.stopWatching();
  }

  private get native(): boolean {
    return typeof this.panel?.showPopover === 'function';
  }

  get isOpen(): boolean {
    if (!this.panel) return false;
    if (!this.native) return this.fallbackOpen;
    try {
      return this.panel.matches(':popover-open');
    } catch {
      return false;
    }
  }

  open(): void {
    if (!this.panel || this.isOpen) return;
    if (this.native) {
      this.panel.showPopover();
      return;
    }
    this.panel.hidden = false;
    this.fallbackOpen = true;
    this.opened();
  }

  close(): void {
    if (!this.panel || !this.isOpen) return;
    const hadFocus = this.panel.contains(document.activeElement);
    if (this.native) {
      this.panel.hidePopover();
    } else {
      this.panel.hidden = true;
      this.fallbackOpen = false;
      this.closed();
    }
    if (hadFocus) this.trigger?.focus();
  }

  private onTriggerClick = (): void => {
    if (this.isOpen) this.close();
    else this.open();
  };

  private onToggle = (event: Event): void => {
    if ((event as ToggleEvent).newState === 'open') this.opened();
    else this.closed();
  };

  private opened(): void {
    const { trigger, panel } = this;
    if (!trigger || !panel) return;
    trigger.setAttribute('aria-expanded', 'true');
    this.reposition();
    this.stopWatching();
    this.release = openLayer(() => this.close());
    window.addEventListener('resize', this.reposition);
    window.addEventListener('scroll', this.reposition, true);
    if (!this.native) document.addEventListener('pointerdown', this.onOutside);
  }

  private closed(): void {
    this.stopWatching();
    this.trigger?.setAttribute('aria-expanded', 'false');
  }

  private stopWatching(): void {
    this.release?.();
    this.release = null;
    window.removeEventListener('resize', this.reposition);
    window.removeEventListener('scroll', this.reposition, true);
    document.removeEventListener('pointerdown', this.onOutside);
  }

  private reposition = (): void => {
    if (this.trigger && this.panel) {
      place(this.trigger, this.panel, 'bottom-start');
    }
  };

  private onOutside = (event: Event): void => {
    if (!this.contains(event.target as Node)) this.close();
  };
}

define('uk-popover', Popover);
